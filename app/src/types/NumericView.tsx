import { useRef, useState } from 'preact/hooks';
import { suggestObjective } from '../engine/rating';
import type { NumericQuestion } from '../model';
import { Tex } from '../ui/tex';
import type { TypeProps } from './common';

/** Eingabe als Mantisse und optionaler Zehnerexponent, z. B. 6,5 · 10⁻⁹. */
export interface NumericInput {
  mantissa: string;
  exponent?: string;
}

export function parseNumeric(input: NumericInput): number | undefined {
  const m = input.mantissa.replace(',', '.');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(m)) return undefined;
  let value = Number(m);
  if (input.exponent !== undefined) {
    if (!/^-?\d+$/.test(input.exponent)) return undefined;
    value *= 10 ** Number(input.exponent);
  }
  return Number.isFinite(value) ? value : undefined;
}

export function isWithinTolerance(value: number, answer: number, tolRel: number): boolean {
  if (answer === 0) return Math.abs(value) <= tolRel;
  return Math.abs(value - answer) <= tolRel * Math.abs(answer);
}

export function formatNumber(x: number): string {
  if (x === 0) return '0';
  const abs = Math.abs(x);
  if (abs >= 1e-3 && abs < 1e6) return x.toLocaleString('de-DE', { maximumSignificantDigits: 4 });
  const exp = Math.floor(Math.log10(abs));
  const mant = x / 10 ** exp;
  return `${mant.toLocaleString('de-DE', { maximumSignificantDigits: 3 })} · 10^${exp}`;
}

const SUP: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };

/** Rechenaufgabe mit eigenem Ziffernfeld (Dezimalkomma, Vorzeichen, Zehnerpotenz). */
export function NumericView({ q, onResult }: TypeProps<NumericQuestion>) {
  const [input, setInput] = useState<NumericInput>({ mantissa: '' });
  const [inExp, setInExp] = useState(false);
  const [checked, setChecked] = useState<{ value: number; correct: boolean } | undefined>();
  const start = useRef(performance.now());

  const field = inExp ? 'exponent' : 'mantissa';
  const current = (inExp ? input.exponent : input.mantissa) ?? '';

  const press = (k: string) => {
    if (checked) return;
    if (k === 'exp') {
      if (inExp) {
        setInExp(false);
        setInput((i) => ({ mantissa: i.mantissa }));
      } else {
        setInExp(true);
        setInput((i) => ({ ...i, exponent: '' }));
      }
      return;
    }
    if (k === 'del') {
      if (inExp && current === '') {
        setInExp(false);
        setInput((i) => ({ mantissa: i.mantissa }));
      } else {
        setInput((i) => ({ ...i, [field]: current.slice(0, -1) }));
      }
      return;
    }
    if (k === '±') {
      setInput((i) => ({ ...i, [field]: current.startsWith('-') ? current.slice(1) : `-${current}` }));
      return;
    }
    if (k === ',' && (inExp || current.includes(','))) return;
    if (current.replace('-', '').length >= 12) return;
    setInput((i) => ({ ...i, [field]: current + k }));
  };

  const value = parseNumeric(input);

  const check = () => {
    if (value === undefined) return;
    const correct = isWithinTolerance(value, q.answer, q.tolerance_rel);
    const responseMs = performance.now() - start.current;
    setChecked({ value, correct });
    onResult({ correct, responseMs, suggested: suggestObjective('numeric', correct, responseMs) });
  };

  const display = (
    <>
      {input.mantissa || (input.exponent === undefined ? <span class="slot-empty">Ergebnis</span> : '1')}
      {input.exponent !== undefined && (
        <>
          {' · 10'}
          <sup class={inExp ? 'is-editing' : ''}>{input.exponent ? [...input.exponent].map((c) => SUP[c] ?? c).join('') : '□'}</sup>
        </>
      )}
    </>
  );

  const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '±', '0', ','];

  return (
    <div class="numeric">
      <div class={`num-display ${checked ? (checked.correct ? 'is-correct' : 'is-wrong') : ''}`}>
        <span class="num-value">{display}</span>
        {q.unit && q.unit !== '–' && <span class="num-unit">{q.unit}</span>}
      </div>

      {!checked && (
        <>
          <div class="keypad">
            {keys.map((k) => (
              <button type="button" key={k} class="key" onClick={() => press(k)}>
                {k}
              </button>
            ))}
            <button type="button" class={`key wide ${inExp ? 'is-on' : ''}`} onClick={() => press('exp')}>
              {inExp ? 'Exponent fertig' : '· 10ˣ'}
            </button>
            <button type="button" class="key" onClick={() => press('del')} aria-label="Löschen">
              ⌫
            </button>
          </div>
          <p class="hint">Toleranz ± {Math.round(q.tolerance_rel * 100)} %</p>
          <button type="button" class="btn primary block" disabled={value === undefined} onClick={check}>
            Antwort prüfen
          </button>
        </>
      )}

      {checked && (
        <div class="solution">
          <p class="label">
            Lösung: <Tex text={`$${formatNumber(q.answer).replace(/\^(-?\d+)/, '^{$1}').replace(/,/g, '{,}')}$`} /> {q.unit !== '–' ? q.unit : ''}
          </p>
          <ol class="steps">
            {q.solution_steps.map((s, i) => (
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
