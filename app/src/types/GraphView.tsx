import { useEffect, useRef, useState } from 'preact/hooks';
import { suggestObjective } from '../engine/rating';
import type { GraphQuestion } from '../model';
import { Tex } from '../ui/tex';
import type { TypeProps } from './common';

// SVGs aus content/media werden als Text eingebunden, damit Hotspots per data-hotspot ansprechbar sind.
const media = import.meta.glob<string>('../../../content/media/*.svg', { eager: true, query: '?raw', import: 'default' });

export function svgFor(path: string): string | undefined {
  const name = path.replace(/^media\//, '');
  const key = Object.keys(media).find((k) => k.endsWith(`/media/${name}`));
  return key ? media[key] : undefined;
}

/** Grafik deuten: Bereich in der Grafik oder in der Liste darunter antippen. */
export function GraphView({ q, onResult }: TypeProps<GraphQuestion>) {
  const box = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<string | undefined>();
  const [checked, setChecked] = useState(false);
  const start = useRef(performance.now());
  const svg = svgFor(q.svg);
  const correctId = q.hotspots.find((h) => h.correct)?.id;

  // Markierung der Hotspots im SVG nachziehen.
  useEffect(() => {
    const root = box.current;
    if (!root) return;
    root.querySelectorAll<SVGElement>('[data-hotspot]').forEach((el) => {
      const id = el.dataset.hotspot;
      el.classList.toggle('hs-selected', id === selected && !checked);
      el.classList.toggle('hs-correct', checked && id === correctId);
      el.classList.toggle('hs-wrong', checked && id === selected && id !== correctId);
    });
  }, [selected, checked, correctId, svg]);

  const onClick = (e: MouseEvent) => {
    if (checked) return;
    const el = (e.target as Element).closest<SVGElement>('[data-hotspot]');
    if (el?.dataset.hotspot) setSelected(el.dataset.hotspot);
  };

  const check = () => {
    const correct = q.hotspots.some((h) => h.id === selected && h.correct);
    const responseMs = performance.now() - start.current;
    setChecked(true);
    onResult({ correct, responseMs, suggested: suggestObjective('graph', correct, responseMs) });
  };

  return (
    <div class="graph">
      {svg ? <div ref={box} class="graph-box" onClick={onClick} dangerouslySetInnerHTML={{ __html: svg }} /> : <p class="msg err">Grafik {q.svg} fehlt.</p>}
      <ul class="options">
        {q.hotspots.map((h) => {
          let state = h.id === selected ? 'is-selected' : '';
          if (checked) state = h.correct ? 'is-correct' : h.id === selected ? 'is-wrong' : '';
          return (
            <li key={h.id}>
              <button type="button" class={`option ${state}`} role="radio" aria-checked={h.id === selected} disabled={checked} onClick={() => setSelected(h.id)}>
                <span class="mark round" aria-hidden="true" />
                <Tex text={h.label} />
              </button>
            </li>
          );
        })}
      </ul>
      {!checked && (
        <button type="button" class="btn primary block" disabled={!selected} onClick={check}>
          Antwort prüfen
        </button>
      )}
    </div>
  );
}
