import { useMemo, useRef, useState } from 'preact/hooks';
import { suggestObjective } from '../engine/rating';
import type { McQuestion } from '../model';
import { Tex } from '../ui/tex';
import { shuffle, type TypeProps } from './common';

export function McView({ q, onResult }: TypeProps<McQuestion>) {
  const options = useMemo(() => shuffle(q.options), [q]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [checked, setChecked] = useState(false);
  const start = useRef(performance.now());

  const toggle = (id: string) => {
    if (checked) return;
    setSelected((prev) => {
      if (!q.multi) return new Set([id]);
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const check = () => {
    const correct = q.options.every((o) => o.correct === selected.has(o.id));
    const responseMs = performance.now() - start.current;
    setChecked(true);
    onResult({ correct, responseMs, suggested: suggestObjective('mc', correct, responseMs) });
  };

  return (
    <div class="mc">
      {q.multi && <p class="hint">Mehrere Antworten können richtig sein.</p>}
      <ul class="options" role={q.multi ? 'group' : 'radiogroup'}>
        {options.map((o) => {
          const isSel = selected.has(o.id);
          let state = '';
          if (checked) {
            if (o.correct && isSel) state = 'is-correct';
            else if (o.correct) state = 'is-missed';
            else if (isSel) state = 'is-wrong';
          }
          return (
            <li key={o.id}>
              <button
                type="button"
                class={`option ${isSel ? 'is-selected' : ''} ${state}`}
                role={q.multi ? 'checkbox' : 'radio'}
                aria-checked={isSel}
                disabled={checked}
                onClick={() => toggle(o.id)}
              >
                <span class={`mark ${q.multi ? 'square' : 'round'}`} aria-hidden="true" />
                <Tex text={o.text} />
              </button>
            </li>
          );
        })}
      </ul>
      {!checked && (
        <button type="button" class="btn primary block" disabled={selected.size === 0} onClick={check}>
          Antwort prüfen
        </button>
      )}
    </div>
  );
}
