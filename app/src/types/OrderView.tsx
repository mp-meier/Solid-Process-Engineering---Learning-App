import { useMemo, useRef, useState } from 'preact/hooks';
import { suggestObjective } from '../engine/rating';
import type { OrderQuestion } from '../model';
import { Tex } from '../ui/tex';
import { shuffle, type TypeProps } from './common';

/** Herleitung sortieren: Schritte in der richtigen Reihenfolge antippen; Antippen in der Liste nimmt einen Schritt zurück. */
export function OrderView({ q, onResult }: TypeProps<OrderQuestion>) {
  const pool = useMemo(() => {
    // Nie in der richtigen Reihenfolge starten.
    let s = shuffle(q.steps.map((_, i) => i));
    for (let n = 0; n < 5 && s.every((v, i) => v === i); n++) s = shuffle(s);
    return s;
  }, [q]);
  const [picked, setPicked] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const start = useRef(performance.now());

  const pick = (i: number) => !checked && setPicked((p) => [...p, i]);
  const unpick = (pos: number) => !checked && setPicked((p) => p.slice(0, pos).concat(p.slice(pos + 1)));

  const check = () => {
    const correct = picked.every((v, i) => v === i);
    const responseMs = performance.now() - start.current;
    setChecked(true);
    onResult({ correct, responseMs, suggested: suggestObjective('order', correct, responseMs) });
  };

  const remaining = pool.filter((i) => !picked.includes(i));
  const rightCount = picked.filter((v, i) => v === i).length;

  return (
    <div class="order">
      <ol class="order-list">
        {picked.map((stepIdx, pos) => (
          <li key={stepIdx}>
            <button
              type="button"
              class={`order-item ${checked ? (stepIdx === pos ? 'is-correct' : 'is-wrong') : 'is-selected'}`}
              onClick={() => unpick(pos)}
              disabled={checked}
            >
              <span class="order-num">{pos + 1}</span>
              <Tex text={q.steps[stepIdx]} />
            </button>
          </li>
        ))}
      </ol>

      {!checked && remaining.length > 0 && (
        <>
          <p class="hint">{picked.length === 0 ? 'Tippe die Schritte in der richtigen Reihenfolge an.' : 'Nächster Schritt:'}</p>
          <div class="pool column">
            {remaining.map((i) => (
              <button type="button" key={i} class="pool-item" onClick={() => pick(i)}>
                <Tex text={q.steps[i]} />
              </button>
            ))}
          </div>
        </>
      )}

      {!checked && (
        <button type="button" class="btn primary block" disabled={remaining.length > 0} onClick={check}>
          Antwort prüfen
        </button>
      )}

      {checked && rightCount < q.steps.length && (
        <div class="solution">
          <p class="label">
            Richtige Reihenfolge ({rightCount}/{q.steps.length} an der richtigen Stelle)
          </p>
          <ol>
            {q.steps.map((s, i) => (
              <li key={i}>
                <Tex text={s} />
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
