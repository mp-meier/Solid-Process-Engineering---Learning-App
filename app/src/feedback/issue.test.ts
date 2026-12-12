import { describe, expect, it } from 'vitest';
import { appIssueUrl, questionIssueUrl, REPO_URL } from './issue';

describe('Feedback-Issue-URL', () => {
  const f = { questionId: 'N04-003', module: 'N', sectionRef: 'n04', kind: 'Fehlerhaft', text: 'Einheit fehlt\nDetails', prompt: 'Wie groß ist τ?' };

  it('füllt Titel, Text und Label', () => {
    const u = new URL(questionIssueUrl(f, '0.1.0'));
    expect(`${u.origin}${u.pathname}`).toBe(`${REPO_URL}/issues/new`);
    expect(u.searchParams.get('labels')).toBe('feedback');
    expect(u.searchParams.get('title')).toBe('[Feedback] N04-003 · Fehlerhaft: Einheit fehlt');
    const body = u.searchParams.get('body')!;
    expect(body).toContain('Modul N, Lernblatt-Abschnitt `n04`');
    expect(body).toContain('> Wie groß ist τ?');
  });

  it('kürzt sehr lange Texte', () => {
    const u = new URL(questionIssueUrl({ ...f, text: 'x'.repeat(20000) }, '0.1.0'));
    expect(u.searchParams.get('body')!.length).toBeLessThanOrEqual(6000);
    expect(u.searchParams.get('title')!.length).toBeLessThanOrEqual(120);
  });

  it('App-Feedback ohne Frage', () => {
    const u = new URL(appIssueUrl('Dunkelmodus zu dunkel', '0.1.0'));
    expect(u.searchParams.get('title')).toBe('[Feedback] App: Dunkelmodus zu dunkel');
  });
});
