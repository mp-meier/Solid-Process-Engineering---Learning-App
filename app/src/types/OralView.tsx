import { useState } from 'preact/hooks';
import { suggestOral } from '../engine/rating';
import type { OralQuestion } from '../model';
import { Tex } from '../ui/tex';
import type { TypeProps } from './common';

/**
 * Mündliche Karte: Frage → laut oder im Kopf erklären → Aufdecken → Kernpunkte abhaken.
 * Die abgehakten Kernpunkte schlagen eine Bewertung vor; Nachfragen simulieren den Prüfer.
 */
export function OralView({ q, onResult }: TypeProps<OralQuestion>) {
  const [revealed, setRevealed] = useState(false);
  const [hit, setHit] = useState<Set<number>>(new Set());
  const [showModel, setShowModel] = useState(false);

  const report = (next: Set<number>) => onResult({ suggested: suggestOral(next.size, q.key_points.length) });

  const reveal = () => {
    setRevealed(true);
    report(hit);
  };

  const toggle = (i: number) => {
    const next = new Set(hit);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    setHit(next);
    report(next);
  };

  if (!revealed) {
    return (
      <div class="oral">
        <p class="hint">Erkläre die Antwort laut oder im Kopf, so wie in der Prüfung. Dann aufdecken.</p>
        <button type="button" class="btn primary block" onClick={reveal}>
          Aufdecken
        </button>
      </div>
    );
  }

  return (
    <div class="oral">
      <p class="label">
        Kernpunkte – abhaken, was du genannt hast ({hit.size}/{q.key_points.length})
      </p>
      <ul class="keypoints">
        {q.key_points.map((p, i) => (
          <li key={i}>
            <button type="button" class={`keypoint ${hit.has(i) ? 'is-hit' : ''}`} role="checkbox" aria-checked={hit.has(i)} onClick={() => toggle(i)}>
              <span class="mark square" aria-hidden="true" />
              <Tex text={p} />
            </button>
          </li>
        ))}
      </ul>

      <button type="button" class="btn ghost block" onClick={() => setShowModel((s) => !s)} aria-expanded={showModel}>
        {showModel ? 'Musterantwort ausblenden' : 'Musterantwort zeigen'}
      </button>
      {showModel && (
        <div class="model-answer">
          <Tex text={q.model_answer} />
        </div>
      )}

      {q.followups && q.followups.length > 0 && (
        <div class="followups">
          <p class="label">Nachfragen des Prüfers</p>
          <ul>
            {q.followups.map((f, i) => (
              <li key={i}>
                <Tex text={f} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
