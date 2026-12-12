// Bewertungsvorschläge (AGENTS.md §6): objektive Typen aus richtig/falsch und Antwortzeit,
// mündliche Karten aus dem Anteil abgehakter Kernpunkte. Marc kann immer anders bewerten.

import { Rating, type Grade } from './scheduler';
import type { QuestionType } from '../model';

/** Zeitschwellen in Sekunden: unter `easy` → Leicht, unter `good` → Gut, sonst Schwer. */
const TIME_THRESHOLDS: Partial<Record<QuestionType, { easy: number; good: number }>> = {
  mc: { easy: 8, good: 25 },
  cloze_formula: { easy: 15, good: 45 },
  match: { easy: 20, good: 60 },
  order: { easy: 20, good: 60 },
  numeric: { easy: 45, good: 150 },
  graph: { easy: 10, good: 30 },
};

export function suggestObjective(type: QuestionType, correct: boolean, responseMs: number): Grade {
  if (!correct) return Rating.Again;
  const t = TIME_THRESHOLDS[type] ?? { easy: 10, good: 30 };
  const s = responseMs / 1000;
  if (s < t.easy) return Rating.Easy;
  if (s < t.good) return Rating.Good;
  return Rating.Hard;
}

/** Unter 50 % → Nochmal, unter 80 % → Schwer, sonst Gut. „Leicht“ wählt Marc selbst. */
export function suggestOral(checked: number, total: number): Grade {
  if (total <= 0) return Rating.Good;
  const ratio = checked / total;
  if (ratio < 0.5) return Rating.Again;
  if (ratio < 0.8) return Rating.Hard;
  return Rating.Good;
}
