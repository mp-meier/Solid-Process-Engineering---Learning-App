// Typen der Fragenbank (entsprechen content/schema/question.schema.json).

export type QuestionType = 'mc' | 'cloze_formula' | 'match' | 'order' | 'numeric' | 'graph' | 'oral';

export interface QuestionBase {
  id: string;
  module: string;
  concept: string;
  type: QuestionType;
  section_ref: string;
  difficulty: 1 | 2 | 3;
  tags: string[];
  prompt: string;
  explanation: string;
  source: string;
  review: 'draft' | 'ok';
}

export interface McOption {
  id: string;
  text: string;
  correct: boolean;
}

export interface McQuestion extends QuestionBase {
  type: 'mc';
  options: McOption[];
  multi: boolean;
}

export interface ClozeQuestion extends QuestionBase {
  type: 'cloze_formula';
  template: string;
  gaps: Record<string, string>;
  distractors: string[];
}

export interface OralQuestion extends QuestionBase {
  type: 'oral';
  key_points: string[];
  model_answer: string;
  followups?: string[];
}

/** Typen, die in späteren Phasen eine eigene Komponente bekommen. */
export interface OtherQuestion extends QuestionBase {
  type: 'match' | 'order' | 'numeric' | 'graph';
  [key: string]: unknown;
}

export type Question = McQuestion | ClozeQuestion | OralQuestion | OtherQuestion;

/** In Phase 1 von der App darstellbare Typen. */
export const SUPPORTED_TYPES: ReadonlySet<QuestionType> = new Set(['mc', 'cloze_formula', 'oral']);

export interface Topic {
  id: string;
  title: string;
  status: 'available' | 'planned';
}
