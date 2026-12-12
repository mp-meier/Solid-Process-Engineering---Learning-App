import type { Grade } from '../engine/scheduler';

export interface AnswerResult {
  /** Objektive Auswertung; bei oral undefiniert. */
  correct?: boolean;
  /** Vorgeschlagene Bewertung. */
  suggested: Grade;
  responseMs?: number;
}

export interface TypeProps<Q> {
  q: Q;
  /** Wird beim Auflösen aufgerufen, bei oral erneut, wenn sich die abgehakten Kernpunkte ändern. */
  onResult: (r: AnswerResult) => void;
}

export function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
