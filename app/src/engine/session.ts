// Sitzungslogik: Warteschlange aufbauen, Lernschritte wieder einreihen, Konzept-Geschwister vorziehen.

import { SUPPORTED_TYPES, type Question } from '../model';
import { dayKey, endOfDay } from './dates';
import { Rating, State, type CardState, type Grade } from './scheduler';
import type { Settings } from './settings';

export type CardMap = ReadonlyMap<string, CardState>;

/** Karten, deren nächste Fälligkeit innerhalb dieses Fensters liegt, kommen in derselben Sitzung wieder. */
export const REQUEUE_WINDOW_MS = 20 * 60_000;
/** Abstand (in Karten), mit dem ein vorgezogenes Konzept-Geschwister eingereiht wird. */
export const SIBLING_GAP = 2;

export function matchesFilter(q: Question, settings: Pick<Settings, 'moduleFilter' | 'tagFilter'>): boolean {
  if (!SUPPORTED_TYPES.has(q.type)) return false;
  if (settings.moduleFilter.length && !settings.moduleFilter.includes(q.module)) return false;
  if (settings.tagFilter.length && !q.tags.some((t) => settings.tagFilter.includes(t))) return false;
  return true;
}

export function isNew(cs: CardState | undefined): boolean {
  return !cs || cs.state === State.New;
}

export function isDue(cs: CardState | undefined, now: Date): boolean {
  return !isNew(cs) && new Date(cs!.due).getTime() <= endOfDay(now).getTime();
}

export function newIntroducedToday(cards: CardMap, now: Date): number {
  const today = dayKey(now);
  let n = 0;
  for (const cs of cards.values()) if (cs.introducedOn === today) n++;
  return n;
}

export interface DueSummary {
  reviews: number;
  newAvailable: number;
  newToday: number;
}

export function dueSummary(questions: Question[], cards: CardMap, settings: Settings, now: Date): DueSummary {
  let reviews = 0;
  let fresh = 0;
  for (const q of questions) {
    if (!matchesFilter(q, settings)) continue;
    const cs = cards.get(q.id);
    if (isDue(cs, now)) reviews++;
    else if (isNew(cs)) fresh++;
  }
  const remaining = Math.max(0, settings.newPerDay - newIntroducedToday(cards, now));
  return { reviews, newAvailable: fresh, newToday: Math.min(fresh, remaining) };
}

/**
 * Baut die Warteschlange einer Sitzung:
 * 1. vorgezogene Konzept-Geschwister aus der letzten Sitzung,
 * 2. fällige Wiederholungen (älteste zuerst),
 * 3. neue Fragen bis zum Tageslimit, in der Reihenfolge der Fragenbank.
 */
export function buildQueue(
  questions: Question[],
  cards: CardMap,
  settings: Settings,
  now: Date,
  boosted: string[] = [],
): string[] {
  const eligible = questions.filter((q) => matchesFilter(q, settings));
  const byId = new Map(eligible.map((q) => [q.id, q]));
  const queue: string[] = [];
  const add = (id: string) => {
    if (!queue.includes(id)) queue.push(id);
  };

  for (const id of boosted) if (byId.has(id)) add(id);

  eligible
    .filter((q) => isDue(cards.get(q.id), now))
    .sort((a, b) => cards.get(a.id)!.due.localeCompare(cards.get(b.id)!.due))
    .forEach((q) => add(q.id));

  let newLeft = Math.max(0, settings.newPerDay - newIntroducedToday(cards, now));
  for (const q of eligible) {
    if (newLeft <= 0) break;
    if (isNew(cards.get(q.id)) && !queue.includes(q.id)) {
      add(q.id);
      newLeft--;
    }
  }

  return queue.slice(0, Math.max(1, settings.sessionSize));
}

/**
 * Sucht eine andere Frage desselben Konzepts, bevorzugt eines anderen Typs,
 * die nicht schon in der Warteschlange steht.
 */
export function pickSibling(
  q: Question,
  questions: Question[],
  exclude: ReadonlySet<string>,
  cards: CardMap,
  settings: Settings,
): Question | undefined {
  const candidates = questions.filter(
    (o) => o.concept === q.concept && o.id !== q.id && !exclude.has(o.id) && matchesFilter(o, settings),
  );
  if (!candidates.length) return undefined;
  const dueTime = (o: Question) => {
    const cs = cards.get(o.id);
    return cs ? new Date(cs.due).getTime() : 0;
  };
  candidates.sort((a, b) => {
    const typeDiff = Number(a.type === q.type) - Number(b.type === q.type);
    return typeDiff !== 0 ? typeDiff : dueTime(a) - dueTime(b);
  });
  return candidates[0];
}

export interface AfterAnswer {
  /** Restliche Warteschlange (ohne die gerade beantwortete Frage). */
  queue: string[];
  /** Falls ein Konzept-Geschwister vorgezogen wurde. */
  siblingId?: string;
}

/**
 * Aktualisiert die Warteschlange nach einer Bewertung.
 * `rest` ist die Warteschlange ohne die gerade beantwortete Frage.
 */
export function afterAnswer(
  q: Question,
  rest: string[],
  next: CardState,
  rating: Grade,
  now: Date,
  questions: Question[],
  cards: CardMap,
  settings: Settings,
): AfterAnswer {
  const queue = [...rest];
  let siblingId: string | undefined;

  if (rating === Rating.Again) {
    const sib = pickSibling(q, questions, new Set([...queue, q.id]), cards, settings);
    if (sib) {
      queue.splice(Math.min(SIBLING_GAP, queue.length), 0, sib.id);
      siblingId = sib.id;
    }
  }

  // Lernschritte ans Ende: So kommt jede geplante Frage einmal dran, bevor sich Fehlversuche wiederholen.
  if (new Date(next.due).getTime() - now.getTime() <= REQUEUE_WINDOW_MS) {
    queue.push(q.id);
  }

  return { queue, siblingId };
}

/** Prüfungsmodus: nur mündliche Fragen, zufällige Reihenfolge über alle Module, unabhängig von Fälligkeit und Filtern. */
export function buildExamQueue(questions: Question[], size: number, random: () => number = Math.random): string[] {
  const oral = questions.filter((q) => q.type === 'oral').map((q) => q.id);
  for (let i = oral.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [oral[i], oral[j]] = [oral[j], oral[i]];
  }
  return oral.slice(0, Math.max(1, size));
}

/** Gezieltes Üben eines Konzepts: alle Fragen dieses Konzepts, unabhängig von der Fälligkeit. */
export function buildConceptQueue(questions: Question[], concept: string): string[] {
  return questions.filter((q) => q.concept === concept && SUPPORTED_TYPES.has(q.type)).map((q) => q.id);
}

/** Letzte 10 Tage vor der Prüfung (AGENTS.md §6). */
export const EXAM_MODE_DAYS = 10;
