import { useState } from 'preact/hooks';
import type { Question } from '../model';
import { addFeedback, type FeedbackEntry } from '../storage/db';

const KINDS: { id: FeedbackEntry['kind']; label: string }[] = [
  { id: 'fehlerhaft', label: 'Fehlerhaft' },
  { id: 'unklar', label: 'Unklar' },
  { id: 'sonstiges', label: 'Sonstiges' },
];

/** Meldung zu einer Frage. Wird lokal gespeichert und mit dem Backup exportiert. */
export function FeedbackDialog({ q, onClose }: { q: Question; onClose: (saved: boolean) => void }) {
  const [kind, setKind] = useState<FeedbackEntry['kind']>('fehlerhaft');
  const [text, setText] = useState('');

  const save = async () => {
    await addFeedback({ questionId: q.id, at: new Date().toISOString(), kind, text: text.trim(), promptExcerpt: q.prompt.slice(0, 160) });
    onClose(true);
  };

  return (
    <div class="dialog-backdrop" onClick={(e) => e.target === e.currentTarget && onClose(false)}>
      <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="fb-title">
        <h2 id="fb-title">Frage {q.id} melden</h2>
        <div class="segmented">
          {KINDS.map((k) => (
            <button type="button" key={k.id} class={kind === k.id ? 'is-on' : ''} onClick={() => setKind(k.id)}>
              {k.label}
            </button>
          ))}
        </div>
        <textarea rows={4} placeholder="Was stimmt nicht? (optional)" value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
        <p class="hint">Die Meldung bleibt auf dem Gerät und wird mit dem Backup exportiert.</p>
        <div class="dialog-actions">
          <button type="button" class="btn ghost" onClick={() => onClose(false)}>
            Abbrechen
          </button>
          <button type="button" class="btn primary" onClick={save}>
            Speichern
          </button>
        </div>
      </div>
    </div>
  );
}
