import { useMemo, useRef, useState } from 'preact/hooks';
import { suggestObjective } from '../engine/rating';
import type { MatchQuestion } from '../model';
import { Tex } from '../ui/tex';
import { shuffle, type TypeProps } from './common';

/**
 * Zuordnen: links eine Zeile antippen (aktiv), dann rechts die passende Karte.
 * Eine zugeordnete Karte steht rechts nicht mehr zur Wahl; erneutes Antippen der Zeile löst die Zuordnung.
 */
export function MatchView({ q, onResult }: TypeProps<MatchQuestion>) {
  const rights = useMemo(() => shuffle(q.pairs.map((p, i) => ({ i, text: p.right }))), [q]);
  const [assign, setAssign] = useState<Record<number, number | undefined>>({});
  const [active, setActive] = useState(0);
  const [checked, setChecked] = useState(false);
  const start = useRef(performance.now());

  const used = new Set(Object.values(assign).filter((v): v is number => v !== undefined));
  const allAssigned = q.pairs.every((_, i) => assign[i] !== undefined);

  const tapLeft = (i: number) => {
    if (checked) return;
    if (i === active && assign[i] !== undefined) setAssign((a) => ({ ...a, [i]: undefined }));
    else setActive(i);
  };

  const tapRight = (ri: number) => {
    if (checked) return;
    const next = { ...assign, [active]: ri };
    setAssign(next);
    const nextFree = q.pairs.findIndex((_, i) => next[i] === undefined);
    if (nextFree >= 0) setActive(nextFree);
  };

  const check = () => {
    const correct = q.pairs.every((_, i) => assign[i] === i);
    const responseMs = performance.now() - start.current;
    setChecked(true);
    onResult({ correct, responseMs, suggested: suggestObjective('match', correct, responseMs) });
  };

  return (
    <div class="match">
      <ul class="match-rows">
        {q.pairs.map((p, i) => {
          const a = assign[i];
          let state = '';
          if (checked) state = a === i ? 'is-correct' : 'is-wrong';
          else if (i === active) state = 'is-active';
          return (
            <li key={i}>
              <button type="button" class={`match-row ${state}`} onClick={() => tapLeft(i)} disabled={checked}>
                <span class="match-left">
                  <Tex text={p.left} />
                </span>
                <span class="match-right">
                  {a !== undefined ? <Tex text={q.pairs[a].right} /> : <span class="slot-empty">antippen, dann zuordnen</span>}
                </span>
                {checked && a !== i && (
                  <span class="match-fix">
                    richtig: <Tex text={p.right} />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {!checked && (
        <>
          <p class="hint">Zuordnung für Zeile {active + 1} wählen:</p>
          <div class="pool">
            {rights
              .filter((r) => !used.has(r.i))
              .map((r) => (
                <button type="button" key={r.i} class="pool-item" onClick={() => tapRight(r.i)}>
                  <Tex text={r.text} />
                </button>
              ))}
          </div>
          <button type="button" class="btn primary block" disabled={!allAssigned} onClick={check}>
            Antwort prüfen
          </button>
        </>
      )}
    </div>
  );
}
