import { describe, expect, it } from 'vitest';
import type { Question } from '../model';
import { addDays, daysUntil, dayKey } from './dates';
import { suggestObjective, suggestOral } from './rating';
import { applyExamCap, capDays, isLeech, Rating, review, State, type CardState } from './scheduler';
import { afterAnswer, buildConceptQueue, buildExamQueue, buildQueue, dueSummary, pickSibling } from './session';
import { conceptStats } from './stats';
import { DEFAULT_SETTINGS, type Settings } from './settings';
import { createEmptyCard } from 'ts-fsrs';

const EXAM = '2027-02-10';
const settings: Settings = { ...DEFAULT_SETTINGS, examDate: EXAM };

function q(id: string, concept: string, type: Question['type'] = 'mc', extra: Partial<Question> = {}): Question {
  return {
    id,
    module: id[0],
    concept,
    type,
    section_ref: id.slice(0, 3).toLowerCase(),
    difficulty: 2,
    tags: [],
    prompt: 'p',
    explanation: 'e',
    source: 's',
    review: 'draft',
    ...(type === 'mc' ? { options: [], multi: false } : {}),
    ...(type === 'oral' ? { key_points: ['k'], model_answer: 'm' } : {}),
    ...(type === 'cloze_formula' ? { template: '{{1}}', gaps: { '1': 'x' }, distractors: [] } : {}),
    ...extra,
  } as Question;
}

describe('dates', () => {
  it('zählt Kalendertage bis zur Prüfung', () => {
    expect(daysUntil(EXAM, new Date(2026, 11, 12, 15))).toBe(60);
    expect(daysUntil(EXAM, new Date(2027, 1, 10, 8))).toBe(0);
    expect(daysUntil(EXAM, new Date(2027, 1, 12))).toBe(-2);
  });
});

describe('Prüfungsdeckel', () => {
  it('cap = max(1, floor(Tage/2))', () => {
    expect(capDays(EXAM, new Date(2026, 11, 12))).toBe(30);
    expect(capDays(EXAM, new Date(2027, 1, 7))).toBe(1);
    expect(capDays(EXAM, new Date(2027, 1, 10))).toBe(1);
    expect(capDays(EXAM, new Date(2027, 2, 1))).toBe(1);
  });

  it('kürzt lange Intervalle und lässt kurze unverändert', () => {
    const now = new Date(2026, 11, 12, 10);
    const long = { ...createEmptyCard(now), state: State.Review, due: addDays(now, 90), scheduled_days: 90 };
    const r1 = applyExamCap(long, now, EXAM);
    expect(r1.capped).toBe(true);
    expect(r1.card.scheduled_days).toBe(30);
    expect(dayKey(r1.card.due)).toBe(dayKey(addDays(now, 30)));

    const short = { ...long, due: addDays(now, 5), scheduled_days: 5 };
    expect(applyExamCap(short, now, EXAM).capped).toBe(false);
  });

  it('jede gelernte Frage wird vor dem Prüfungstag erneut fällig', () => {
    // Simuliert eine stets mit „Leicht“ beantwortete Karte über die gesamte Vorbereitungszeit.
    let now = new Date(2026, 11, 12, 9);
    let cs: CardState | undefined;
    const exam = new Date(2027, 1, 10);
    let reviewsInLastWeek = 0;
    while (now < exam) {
      cs = review('A01-001', cs, Rating.Easy, now, EXAM).next;
      const due = new Date(cs.due);
      expect(due.getTime()).toBeLessThan(addDays(exam, 1).getTime());
      if (daysUntil(EXAM, now) <= 7) reviewsInLastWeek++;
      now = due;
    }
    expect(reviewsInLastWeek).toBeGreaterThan(0);
  });
});

describe('review', () => {
  it('führt Lapses, Nochmal-Zähler und Einführungstag', () => {
    const t0 = new Date(2026, 11, 12, 9);
    let cs = review('X', undefined, Rating.Good, t0, EXAM).next;
    expect(cs.introducedOn).toBe('2026-12-12');
    cs = review('X', cs, Rating.Good, new Date(t0.getTime() + 15 * 60_000), EXAM).next;
    expect(cs.state).toBe(State.Review);
    const r = review('X', cs, Rating.Again, new Date(cs.due), EXAM);
    expect(r.next.lapses).toBe(1);
    expect(r.next.againCount).toBe(1);
    expect(r.next.introducedOn).toBe('2026-12-12');
    expect(r.log.stateBefore).toBe(State.Review);
  });

  it('erkennt Leeches ab 4 Lapses', () => {
    expect(isLeech(undefined)).toBe(false);
    expect(isLeech({ lapses: 3 } as CardState)).toBe(false);
    expect(isLeech({ lapses: 4 } as CardState)).toBe(true);
  });
});

describe('Bewertungsvorschlag', () => {
  it('objektive Typen', () => {
    expect(suggestObjective('mc', false, 1000)).toBe(Rating.Again);
    expect(suggestObjective('mc', true, 3000)).toBe(Rating.Easy);
    expect(suggestObjective('mc', true, 12_000)).toBe(Rating.Good);
    expect(suggestObjective('mc', true, 60_000)).toBe(Rating.Hard);
  });
  it('mündlich nach Kernpunkten', () => {
    expect(suggestOral(1, 4)).toBe(Rating.Again);
    expect(suggestOral(2, 4)).toBe(Rating.Hard);
    expect(suggestOral(4, 5)).toBe(Rating.Good);
    expect(suggestOral(5, 5)).toBe(Rating.Good);
  });
});

describe('Sitzung', () => {
  const now = new Date(2026, 11, 12, 9);
  const qs = [q('A01-001', 'c1'), q('A01-002', 'c1', 'oral'), q('A02-001', 'c2'), q('A02-002', 'c2', 'cloze_formula'), q('A03-001', 'c3', 'numeric', { answer: 1, tolerance_rel: 0.1, unit: '', solution_steps: ['x'] } as Partial<Question>)];

  it('fällige Wiederholungen vor neuen, Tageslimit', () => {
    const due: CardState = { ...review('A02-001', undefined, Rating.Good, addDays(now, -5), EXAM).next, due: addDays(now, -1).toISOString(), state: State.Review, introducedOn: '2026-12-07' };
    const cards = new Map([[due.questionId, due]]);
    const queue = buildQueue(qs, cards, { ...settings, newPerDay: 2 }, now);
    expect(queue).toEqual(['A02-001', 'A01-001', 'A01-002']);
    expect(dueSummary(qs, cards, { ...settings, newPerDay: 2 }, now)).toEqual({ reviews: 1, newAvailable: 4, newToday: 2 });
  });

  it('rechnet heute eingeführte Fragen auf das Tageslimit an', () => {
    const cs = review('A01-001', undefined, Rating.Good, now, EXAM).next;
    const cards = new Map([[cs.questionId, { ...cs, due: addDays(now, 3).toISOString(), state: State.Review }]]);
    expect(buildQueue(qs, cards, { ...settings, newPerDay: 2 }, now)).toEqual(['A01-002']);
  });

  it('Modul- und Tag-Filter', () => {
    const tagged = [...qs, q('B01-001', 'c9', 'mc', { tags: ['pruefer'] })];
    expect(buildQueue(tagged, new Map(), { ...settings, moduleFilter: ['B'] }, now)).toEqual(['B01-001']);
    expect(buildQueue(tagged, new Map(), { ...settings, tagFilter: ['pruefer'] }, now)).toEqual(['B01-001']);
  });

  it('vorgezogene Geschwister stehen vorne', () => {
    expect(buildQueue(qs, new Map(), settings, now, ['A02-002'])[0]).toBe('A02-002');
  });

  it('wählt ein Geschwister anderen Typs', () => {
    const sib = pickSibling(qs[0], qs, new Set(), new Map(), settings);
    expect(sib?.id).toBe('A01-002');
    expect(pickSibling(qs[0], qs, new Set(['A01-002']), new Map(), settings)).toBeUndefined();
  });

  it('„Nochmal“ zieht Geschwister vor und reiht die Frage wieder ein', () => {
    const r = review('A01-001', undefined, Rating.Again, now, EXAM);
    const out = afterAnswer(qs[0], ['A02-001', 'A02-002', 'X', 'Y'], r.next, Rating.Again, now, qs, new Map(), settings);
    expect(out.siblingId).toBe('A01-002');
    expect(out.queue).toEqual(['A02-001', 'A02-002', 'A01-002', 'X', 'Y', 'A01-001']);
  });

  it('Karten mit langem Intervall kommen nicht wieder', () => {
    const next = { ...review('A01-001', undefined, Rating.Easy, now, EXAM).next };
    const out = afterAnswer(qs[0], ['A02-001'], next, Rating.Easy, now, qs, new Map(), settings);
    expect(out.queue).toEqual(['A02-001']);
  });
});

describe('Übungsmodi und Statistik', () => {
  const now = new Date(2026, 11, 12, 9);
  const qs = [q('A01-001', 'c1'), q('A01-002', 'c1', 'oral'), q('B01-001', 'c2', 'oral'), q('B01-002', 'c2')];

  it('Prüfungsmodus: nur mündliche Fragen über alle Module', () => {
    const queue = buildExamQueue(qs, 10, () => 0.5);
    expect(queue.sort()).toEqual(['A01-002', 'B01-001']);
    expect(buildExamQueue(qs, 1)).toHaveLength(1);
  });

  it('Konzept-Übung: alle Fragen des Konzepts', () => {
    expect(buildConceptQueue(qs, 'c2')).toEqual(['B01-001', 'B01-002']);
  });

  it('Schwachstellen nach Fehlerquote sortiert', () => {
    const bad = review('A01-001', undefined, Rating.Again, now, EXAM).next;
    const good = review('B01-001', undefined, Rating.Good, now, EXAM).next;
    const stats = conceptStats(qs, new Map([[bad.questionId, bad], [good.questionId, good]]));
    expect(stats.map((s) => s.concept)).toEqual(['c1', 'c2']);
    expect(stats[0].errorRate).toBe(1);
    expect(stats[1].errorRate).toBe(0);
  });
});
