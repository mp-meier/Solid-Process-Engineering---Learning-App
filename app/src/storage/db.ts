// Lokaler Speicher in IndexedDB. Der Lernstand verlässt das Gerät nur über den Backup-Export.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { CardState, ReviewLog } from '../engine/scheduler';
import { DEFAULT_SETTINGS, type Settings } from '../engine/settings';

export interface FeedbackEntry {
  id?: number;
  questionId: string;
  at: string;
  kind: 'fehlerhaft' | 'unklar' | 'sonstiges';
  text: string;
  /** Anfang des Fragetexts, damit die Meldung auch nach ID-Änderungen zuzuordnen ist. */
  promptExcerpt: string;
}

export interface StoredReview extends ReviewLog {
  id?: number;
}

interface LernDB extends DBSchema {
  cards: { key: string; value: CardState };
  reviews: { key: number; value: StoredReview; indexes: { questionId: string } };
  feedback: { key: number; value: FeedbackEntry };
  meta: { key: string; value: unknown };
}

const DB_NAME = 'spe-lernapp';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<LernDB>> | undefined;

export function db(): Promise<IDBPDatabase<LernDB>> {
  dbPromise ??= openDB<LernDB>(DB_NAME, DB_VERSION, {
    upgrade(d) {
      d.createObjectStore('cards', { keyPath: 'questionId' });
      const reviews = d.createObjectStore('reviews', { keyPath: 'id', autoIncrement: true });
      reviews.createIndex('questionId', 'questionId');
      d.createObjectStore('feedback', { keyPath: 'id', autoIncrement: true });
      d.createObjectStore('meta');
    },
  });
  return dbPromise;
}

/** Nur für Tests: Verbindung schließen und neu öffnen lassen. */
export async function resetConnection(): Promise<void> {
  if (dbPromise) (await dbPromise).close();
  dbPromise = undefined;
}

export interface AppState {
  cards: Map<string, CardState>;
  settings: Settings;
  lastBackupAt?: string;
  boosted: string[];
  feedbackCount: number;
  reviewCount: number;
}

export async function loadState(): Promise<AppState> {
  const d = await db();
  const [cards, settings, lastBackupAt, boosted, feedbackCount, reviewCount] = await Promise.all([
    d.getAll('cards'),
    d.get('meta', 'settings') as Promise<Partial<Settings> | undefined>,
    d.get('meta', 'lastBackupAt') as Promise<string | undefined>,
    d.get('meta', 'boosted') as Promise<string[] | undefined>,
    d.count('feedback'),
    d.count('reviews'),
  ]);
  return {
    cards: new Map(cards.map((c) => [c.questionId, c])),
    settings: { ...DEFAULT_SETTINGS, ...settings },
    lastBackupAt,
    boosted: boosted ?? [],
    feedbackCount,
    reviewCount,
  };
}

/** Speichert Kartenstand und Protokolleintrag atomar. */
export async function saveReview(next: CardState, log: ReviewLog): Promise<void> {
  const d = await db();
  const tx = d.transaction(['cards', 'reviews'], 'readwrite');
  await Promise.all([tx.objectStore('cards').put(next), tx.objectStore('reviews').add({ ...log }), tx.done]);
}

export async function saveSettings(settings: Settings): Promise<void> {
  await (await db()).put('meta', settings, 'settings');
}

export async function saveBoosted(ids: string[]): Promise<void> {
  await (await db()).put('meta', ids, 'boosted');
}

export async function saveLastBackup(at: string): Promise<void> {
  await (await db()).put('meta', at, 'lastBackupAt');
}

export async function addFeedback(entry: FeedbackEntry): Promise<void> {
  await (await db()).add('feedback', entry);
}

export async function allFeedback(): Promise<FeedbackEntry[]> {
  return (await db()).getAll('feedback');
}

export async function allReviews(): Promise<StoredReview[]> {
  return (await db()).getAll('reviews');
}
