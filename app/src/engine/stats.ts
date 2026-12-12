// Schwachstellen pro Konzept (AGENTS.md §5): Fehlerquote und Lapses aus dem Kartenstand.

import type { Question } from '../model';
import { isLeech, type CardState } from './scheduler';

export interface ConceptStat {
  concept: string;
  module: string;
  section_ref: string;
  questionIds: string[];
  /** Beantwortungen insgesamt (FSRS reps). */
  reps: number;
  /** Antworten mit „Nochmal“. */
  again: number;
  lapses: number;
  leeches: number;
  /** Anteil „Nochmal“ an allen Antworten (0–1). */
  errorRate: number;
}

export function conceptStats(questions: Question[], cards: ReadonlyMap<string, CardState>): ConceptStat[] {
  const byConcept = new Map<string, ConceptStat>();
  for (const q of questions) {
    let s = byConcept.get(q.concept);
    if (!s) {
      s = { concept: q.concept, module: q.module, section_ref: q.section_ref, questionIds: [], reps: 0, again: 0, lapses: 0, leeches: 0, errorRate: 0 };
      byConcept.set(q.concept, s);
    }
    s.questionIds.push(q.id);
    const cs = cards.get(q.id);
    if (!cs) continue;
    s.reps += cs.reps;
    s.again += cs.againCount;
    s.lapses += cs.lapses;
    if (isLeech(cs)) s.leeches++;
  }
  const out = [...byConcept.values()].filter((s) => s.reps > 0);
  for (const s of out) s.errorRate = s.again / s.reps;
  // Schwächste zuerst: Fehlerquote, dann Lapses, dann Anzahl Fehlversuche.
  return out.sort((a, b) => b.errorRate - a.errorRate || b.lapses - a.lapses || b.again - a.again);
}

/** Lesbarer Name aus dem kebab-case-Schlüssel. */
export function conceptLabel(concept: string): string {
  const s = concept.replace(/-/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
