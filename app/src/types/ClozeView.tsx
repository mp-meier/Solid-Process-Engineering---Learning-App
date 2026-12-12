import { useMemo, useRef, useState } from 'preact/hooks';
import { suggestObjective } from '../engine/rating';
import type { ClozeQuestion } from '../model';
import { Formula, texToHtml } from '../ui/tex';
import { shuffle, type TypeProps } from './common';

const norm = (s: string) => s.replace(/\s+/g, '');

/**
 * Lückenformel: Lücken werden durch Antippen aus einer Token-Bank gefüllt (keine Tastatur).
 * Lücke antippen wählt sie aus; eine ausgewählte, gefüllte Lücke erneut antippen leert sie.
 */
export function ClozeView({ q, onResult }: TypeProps<ClozeQuestion>) {
  const keys = useMemo(() => Object.keys(q.gaps).sort((a, b) => Number(a) - Number(b)), [q]);
  const bank = useMemo(() => shuffle([...new Set([...Object.values(q.gaps), ...q.distractors])]), [q]);
  const [filled, setFilled] = useState<Record<string, string | undefined>>({});
  const [active, setActive] = useState<string>(keys[0]);
  const [checked, setChecked] = useState(false);
  const start = useRef(performance.now());

  const isRight = (k: string) => filled[k] !== undefined && norm(filled[k]!) === norm(q.gaps[k]);

  const html = useMemo(() => {
    const tex = q.template.replace(/\{\{(\d+)\}\}/g, (_, k: string) => {
      const v = filled[k];
      const body = v !== undefined ? `\\boxed{${v}}` : `\\boxed{\\,?_{${k}}\\,}`;
      let cls = 'gap';
      if (checked) cls += isRight(k) ? ' gap-right' : ' gap-wrong';
      else if (k === active) cls += ' gap-active';
      return `\\htmlData{gap=${k}}{\\htmlClass{${cls}}{${body}}}`;
    });
    return texToHtml(tex, true);
  }, [q, filled, active, checked]);

  const selectGap = (k: string) => {
    if (checked) return;
    if (k === active && filled[k] !== undefined) {
      setFilled((f) => ({ ...f, [k]: undefined }));
    } else {
      setActive(k);
    }
  };

  const place = (token: string) => {
    if (checked) return;
    const next = { ...filled, [active]: token };
    setFilled(next);
    const nextEmpty = keys.find((k) => next[k] === undefined && k !== active) ?? keys.find((k) => next[k] === undefined);
    if (nextEmpty) setActive(nextEmpty);
  };

  const onFormulaClick = (e: MouseEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-gap]');
    if (el?.dataset.gap) selectGap(el.dataset.gap);
  };

  const allFilled = keys.every((k) => filled[k] !== undefined);

  const check = () => {
    const correct = keys.every(isRight);
    const responseMs = performance.now() - start.current;
    setChecked(true);
    onResult({ correct, responseMs, suggested: suggestObjective('cloze_formula', correct, responseMs) });
  };

  const solution = useMemo(() => q.template.replace(/\{\{(\d+)\}\}/g, (_, k: string) => `\\htmlClass{gap-solution}{${q.gaps[k]}}`), [q]);

  return (
    <div class="cloze">
      <div class="formula-box" onClick={onFormulaClick} dangerouslySetInnerHTML={{ __html: html }} />

      <div class="slots" aria-label="Lücken">
        {keys.map((k) => (
          <button
            type="button"
            key={k}
            class={`slot ${k === active && !checked ? 'is-active' : ''} ${checked ? (isRight(k) ? 'is-correct' : 'is-wrong') : ''}`}
            onClick={() => selectGap(k)}
            disabled={checked}
          >
            <span class="slot-num">{k}</span>
            {filled[k] !== undefined ? <Formula tex={filled[k]!} /> : <span class="slot-empty">leer</span>}
          </button>
        ))}
      </div>

      {!checked && (
        <>
          <p class="hint">Lücke {active} füllen:</p>
          <div class="bank">
            {bank.map((t) => (
              <button type="button" key={t} class="token" onClick={() => place(t)}>
                <Formula tex={t} />
              </button>
            ))}
          </div>
          <button type="button" class="btn primary block" disabled={!allFilled} onClick={check}>
            Antwort prüfen
          </button>
        </>
      )}

      {checked && !keys.every(isRight) && (
        <div class="solution">
          <p class="label">Richtig wäre</p>
          <Formula tex={solution} display />
        </div>
      )}
    </div>
  );
}
