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

export interface MatchQuestion extends QuestionBase {
  type: 'match';
  pairs: { left: string; right: string }[];
}

export interface OrderQuestion extends QuestionBase {
  type: 'order';
  /** Schritte in der richtigen Reihenfolge; die App mischt sie. */
  steps: string[];
}

export interface NumericQuestion extends QuestionBase {
  type: 'numeric';
  answer: number;
  tolerance_rel: number;
  unit: string;
  solution_steps: string[];
}

export interface GraphQuestion extends QuestionBase {
  type: 'graph';
  /** Pfad relativ zu content/, z. B. media/waschkurve.svg. */
  svg: string;
  hotspots: { id: string; label: string; correct: boolean }[];
}

export type Question = McQuestion | ClozeQuestion | OralQuestion | MatchQuestion | OrderQuestion | NumericQuestion | GraphQuestion;

/** Von der App darstellbare Typen. */
export const SUPPORTED_TYPES: ReadonlySet<QuestionType> = new Set(['mc', 'cloze_formula', 'oral', 'match', 'order', 'numeric', 'graph']);

export interface Topic {
  id: string;
  title: string;
  status: 'available' | 'planned';
}
