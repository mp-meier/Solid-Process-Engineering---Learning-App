// Export und Import des Lernstands als JSON-Datei (Gerätewechsel, Browser-Datenverlust).

import type { CardState } from '../engine/scheduler';
import { DEFAULT_SETTINGS, type Settings } from '../engine/settings';
import { allFeedback, allReviews, db, loadState, saveLastBackup, type FeedbackEntry, type StoredReview } from './db';

export const BACKUP_FORMAT = 'spe-lernapp-backup';
export const BACKUP_VERSION = 1;
export const BACKUP_REMINDER_DAYS = 7;

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  settings: Settings;
  cards: CardState[];
  reviews: StoredReview[];
  feedback: FeedbackEntry[];
  boosted: string[];
}

export async function createBackup(now = new Date()): Promise<Backup> {
  const [state, reviews, feedback] = await Promise.all([loadState(), allReviews(), allFeedback()]);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    settings: state.settings,
    cards: [...state.cards.values()],
    reviews,
    feedback,
    boosted: state.boosted,
  };
}

export function backupFileName(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `lernstand-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

/** Prüft eine Backup-Datei und wirft bei Problemen einen Fehler mit deutscher Meldung. */
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Die Datei ist kein gültiges JSON.');
  }
  const b = data as Partial<Backup>;
  if (!b || typeof b !== 'object' || b.format !== BACKUP_FORMAT) {
    throw new Error('Die Datei ist kein Backup dieser Lern-App.');
  }
  if (typeof b.version !== 'number' || b.version > BACKUP_VERSION) {
    throw new Error(`Backup-Version ${String(b.version)} wird von dieser App-Version nicht unterstützt.`);
  }
  if (!Array.isArray(b.cards) || !Array.isArray(b.reviews) || !Array.isArray(b.feedback)) {
    throw new Error('Das Backup ist unvollständig (cards, reviews oder feedback fehlt).');
  }
  for (const c of b.cards) {
    if (typeof c?.questionId !== 'string' || typeof c.due !== 'string' || typeof c.state !== 'number') {
      throw new Error('Das Backup enthält einen ungültigen Karteneintrag.');
    }
  }
  return {
    format: BACKUP_FORMAT,
    version: b.version,
    exportedAt: String(b.exportedAt ?? ''),
    settings: { ...DEFAULT_SETTINGS, ...(b.settings ?? {}) },
    cards: b.cards,
    reviews: b.reviews,
    feedback: b.feedback,
    boosted: Array.isArray(b.boosted) ? b.boosted : [],
  };
}

/** Ersetzt den gesamten lokalen Lernstand durch das Backup. */
export async function restoreBackup(b: Backup): Promise<void> {
  const d = await db();
  const tx = d.transaction(['cards', 'reviews', 'feedback', 'meta'], 'readwrite');
  const cards = tx.objectStore('cards');
  const reviews = tx.objectStore('reviews');
  const feedback = tx.objectStore('feedback');
  const meta = tx.objectStore('meta');
  await Promise.all([cards.clear(), reviews.clear(), feedback.clear()]);
  await Promise.all([
    ...b.cards.map((c) => cards.put(c)),
    ...b.reviews.map((r) => reviews.put(r)),
    ...b.feedback.map((f) => feedback.put(f)),
    meta.put(b.settings, 'settings'),
    meta.put(b.boosted, 'boosted'),
    // Das importierte Backup zählt als letzter Sicherungsstand.
    meta.put(b.exportedAt || new Date().toISOString(), 'lastBackupAt'),
  ]);
  await tx.done;
}

/** Erzeugt die Datei und bietet sie zum Teilen (iOS) oder als Download an. */
export async function exportBackup(now = new Date()): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const backup = await createBackup(now);
  const json = JSON.stringify(backup, null, 1);
  const name = backupFileName(now);
  const file = new File([json], name, { type: 'application/json' });

  let result: 'shared' | 'downloaded' | 'cancelled' = 'downloaded';
  if (navigator.canShare?.({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
    try {
      await navigator.share({ files: [file], title: 'Lernstand-Backup' });
      result = 'shared';
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'cancelled';
      download(file);
    }
  } else {
    download(file);
  }
  await saveLastBackup(now.toISOString());
  return result;
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function backupOverdue(lastBackupAt: string | undefined, hasProgress: boolean, now = new Date()): boolean {
  if (!hasProgress) return false;
  if (!lastBackupAt) return true;
  return now.getTime() - new Date(lastBackupAt).getTime() > BACKUP_REMINDER_DAYS * 86_400_000;
}
