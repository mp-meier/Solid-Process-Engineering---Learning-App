// FSRS-Scheduling pro Frage mit Deckel für den Prüfungstermin (AGENTS.md §6).

import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card, type Grade } from 'ts-fsrs';
import { addDays, dayKey, daysUntil } from './dates';

export { Rating, State };
export type { Grade };

/** Persistierter Lernstand einer Frage (JSON-serialisierbar, Datumswerte als ISO-String). */
export interface CardState {
  questionId: string;
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: State;
  last_review?: string;
  /** Tag (YYYY-MM-DD), an dem die Frage zum ersten Mal beantwortet wurde. */
  introducedOn?: string;
  /** Anzahl Antworten mit Bewertung „Nochmal“. */
  againCount: number;
}

export interface ReviewLog {
  questionId: string;
  at: string;
  rating: Grade;
  /** Zustand vor der Antwort. */
  stateBefore: State;
  /** Neues Intervall in Tagen nach Deckelung. */
  scheduledDays: number;
  /** Ob der Deckel gegriffen hat. */
  capped: boolean;
  /** Antwortzeit in Millisekunden (falls gemessen). */
  responseMs?: number;
  /** Objektive Richtig/Falsch-Auswertung (nicht bei oral). */
  correct?: boolean;
}

export const LEECH_LAPSES = 4;

const scheduler = fsrs(
  generatorParameters({
    request_retention: 0.9,
    maximum_interval: 365,
    enable_fuzz: true,
    enable_short_term: true,
    learning_steps: ['1m', '10m'],
    relearning_steps: ['10m'],
  }),
);

export function toCard(cs: CardState | undefined, now: Date): Card {
  if (!cs) return createEmptyCard(now);
  return {
    due: new Date(cs.due),
    stability: cs.stability,
    difficulty: cs.difficulty,
    elapsed_days: cs.elapsed_days,
    scheduled_days: cs.scheduled_days,
    learning_steps: cs.learning_steps,
    reps: cs.reps,
    lapses: cs.lapses,
    state: cs.state,
    last_review: cs.last_review ? new Date(cs.last_review) : undefined,
  };
}

function fromCard(questionId: string, card: Card, prev: CardState | undefined, now: Date, rating: Grade): CardState {
  return {
    questionId,
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review?.toISOString(),
    introducedOn: prev?.introducedOn ?? dayKey(now),
    againCount: (prev?.againCount ?? 0) + (rating === Rating.Again ? 1 : 0),
  };
}

/** Maximales Intervall in Tagen: max(1, Tage_bis_Prüfung / 2), abgerundet. */
export function capDays(examDate: string, now: Date): number {
  return Math.max(1, Math.floor(daysUntil(examDate, now) / 2));
}

/**
 * Deckelt ein FSRS-Intervall: min(FSRS-Intervall, max(1, Tage_bis_Prüfung / 2)).
 * So wird jede gelernte Frage vor dem Prüfungstermin mindestens noch einmal fällig.
 * Kurzfristige Lernschritte (Minuten) bleiben unberührt, weil sie unter dem Deckel liegen.
 */
export function applyExamCap(card: Card, now: Date, examDate: string): { card: Card; capped: boolean } {
  const cap = capDays(examDate, now);
  const latest = addDays(now, cap);
  if (card.due.getTime() <= latest.getTime()) return { card, capped: false };
  return { card: { ...card, due: latest, scheduled_days: cap }, capped: true };
}

export interface ReviewResult {
  next: CardState;
  log: ReviewLog;
}

export function review(
  questionId: string,
  prev: CardState | undefined,
  rating: Grade,
  now: Date,
  examDate: string,
  extra: { responseMs?: number; correct?: boolean } = {},
): ReviewResult {
  const before = toCard(prev, now);
  const { card: raw } = scheduler.next(before, now, rating);
  const { card, capped } = applyExamCap(raw, now, examDate);
  return {
    next: fromCard(questionId, card, prev, now, rating),
    log: {
      questionId,
      at: now.toISOString(),
      rating,
      stateBefore: before.state,
      scheduledDays: card.scheduled_days,
      capped,
      ...extra,
    },
  };
}

export function isLeech(cs: CardState | undefined): boolean {
  return (cs?.lapses ?? 0) >= LEECH_LAPSES;
}

/** Beschriftung für die Bewertungsknöpfe. */
export const RATING_LABELS: Record<Grade, string> = {
  [Rating.Again]: 'Nochmal',
  [Rating.Hard]: 'Schwer',
  [Rating.Good]: 'Gut',
  [Rating.Easy]: 'Leicht',
};

export const GRADES: Grade[] = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy];

/** Vorschau der nächsten Fälligkeit je Bewertung (für die Knöpfe), inkl. Deckel. */
export function previewIntervals(prev: CardState | undefined, now: Date, examDate: string): Record<Grade, Date> {
  const card = toCard(prev, now);
  const out = {} as Record<Grade, Date>;
  for (const g of GRADES) {
    out[g] = applyExamCap(scheduler.next(card, now, g).card, now, examDate).card.due;
  }
  return out;
}

export function formatInterval(due: Date, now: Date): string {
  const min = Math.round((due.getTime() - now.getTime()) / 60_000);
  if (min < 60) return `${Math.max(1, min)} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  if (d < 31) return `${d} d`;
  return `${Math.round(d / 30)} Mon.`;
}
