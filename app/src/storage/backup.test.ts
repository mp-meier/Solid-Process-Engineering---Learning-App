import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { Rating, review } from '../engine/scheduler';
import { DEFAULT_SETTINGS } from '../engine/settings';
import { backupOverdue, createBackup, parseBackup, restoreBackup } from './backup';
import { addFeedback, loadState, saveReview, saveSettings } from './db';

describe('Backup', () => {
  it('Roundtrip: Export → JSON → Import stellt den Lernstand wieder her', async () => {
    const now = new Date(2026, 11, 12, 10);
    const r = review('A01-001', undefined, Rating.Good, now, '2027-02-10', { responseMs: 4000, correct: true });
    await saveReview(r.next, r.log);
    await saveSettings({ ...DEFAULT_SETTINGS, newPerDay: 12 });
    await addFeedback({ questionId: 'A01-001', at: now.toISOString(), kind: 'unklar', text: 'Test', promptExcerpt: 'p' });

    const json = JSON.stringify(await createBackup(now));
    const parsed = parseBackup(json);
    expect(parsed.cards).toHaveLength(1);
    expect(parsed.reviews).toHaveLength(1);
    expect(parsed.feedback).toHaveLength(1);

    // Lokalen Stand verändern, dann wiederherstellen.
    const r2 = review('A03-001', undefined, Rating.Again, now, '2027-02-10');
    await saveReview(r2.next, r2.log);
    await restoreBackup(parsed);

    const state = await loadState();
    expect([...state.cards.keys()]).toEqual(['A01-001']);
    expect(state.settings.newPerDay).toBe(12);
    expect(state.feedbackCount).toBe(1);
    expect(state.reviewCount).toBe(1);
    expect(state.lastBackupAt).toBe(now.toISOString());
  });

  it('weist fremde oder kaputte Dateien ab', () => {
    expect(() => parseBackup('kein json')).toThrow(/kein gültiges JSON/);
    expect(() => parseBackup('{"format":"anders"}')).toThrow(/kein Backup/);
    expect(() => parseBackup('{"format":"spe-lernapp-backup","version":99,"cards":[],"reviews":[],"feedback":[]}')).toThrow(/Version/);
    expect(() => parseBackup('{"format":"spe-lernapp-backup","version":1,"cards":[{}],"reviews":[],"feedback":[]}')).toThrow(/Karteneintrag/);
  });

  it('erinnert nach 7 Tagen', () => {
    const now = new Date(2026, 11, 12);
    expect(backupOverdue(undefined, false, now)).toBe(false);
    expect(backupOverdue(undefined, true, now)).toBe(true);
    expect(backupOverdue(new Date(2026, 11, 8).toISOString(), true, now)).toBe(false);
    expect(backupOverdue(new Date(2026, 11, 4).toISOString(), true, now)).toBe(true);
  });
});
