// Lädt Fragenbank und Module aus /content. Der Inhalt wird beim Build in die App gebündelt.

import topicsJson from '../../content/topics.json';
import type { Question, Topic } from './model';

export const topics = topicsJson as Topic[];

const files = import.meta.glob<Question[]>('../../content/questions/*.json', { eager: true, import: 'default' });

const order = new Map(topics.map((t, i) => [t.id, i]));

/** Alle Fragen, sortiert nach Modulreihenfolge aus topics.json, dann nach ID. */
export const questions: Question[] = Object.values(files)
  .flat()
  .sort((a, b) => (order.get(a.module) ?? 99) - (order.get(b.module) ?? 99) || a.id.localeCompare(b.id));

export const questionsById = new Map(questions.map((q) => [q.id, q]));

export const allTags: string[] = [...new Set(questions.flatMap((q) => q.tags))].sort();
