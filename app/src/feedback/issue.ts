// Feedback als vorausgefülltes GitHub-Issue. Die App braucht dafür weder Server noch Token:
// Sie öffnet nur die URL, das Absenden passiert angemeldet im Browser oder in der GitHub-App.

export const REPO_URL = 'https://github.com/mp-meier/Solid-Process-Engineering---Learning-App';
export const FEEDBACK_LABEL = 'feedback';

/** GitHub schneidet sehr lange URLs ab; der Text wird vorher gekürzt. */
const MAX_BODY = 6000;

export interface QuestionFeedback {
  questionId: string;
  module: string;
  sectionRef: string;
  kind: string;
  text: string;
  prompt: string;
}

function clip(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

function url(title: string, body: string): string {
  const p = new URLSearchParams({ title: clip(title, 120), body: clip(body, MAX_BODY), labels: FEEDBACK_LABEL });
  return `${REPO_URL}/issues/new?${p.toString()}`;
}

export function questionIssueUrl(f: QuestionFeedback, version: string): string {
  const title = `[Feedback] ${f.questionId} · ${f.kind}${f.text ? `: ${clip(f.text.split('\n')[0], 60)}` : ''}`;
  const body = [
    '<!-- app-feedback: frage -->',
    `**Frage:** ${f.questionId} (Modul ${f.module}, Lernblatt-Abschnitt \`${f.sectionRef}\`)`,
    `**Art:** ${f.kind}`,
    '',
    '**Hinweis:**',
    f.text || '_(kein Text)_',
    '',
    '**Fragetext:**',
    `> ${clip(f.prompt, 600).replace(/\n/g, '\n> ')}`,
    '',
    `_App-Version ${version}_`,
  ].join('\n');
  return url(title, body);
}

export function appIssueUrl(text: string, version: string): string {
  const title = `[Feedback] App: ${clip(text.split('\n')[0] || 'Änderungswunsch', 70)}`;
  const body = ['<!-- app-feedback: app -->', '**Wunsch oder Fehler zur App:**', text || '_(kein Text)_', '', `_App-Version ${version}_`].join('\n');
  return url(title, body);
}
