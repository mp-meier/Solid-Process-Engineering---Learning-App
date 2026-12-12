import { questions, topics } from '../content';
import type { CardState } from '../engine/scheduler';
import { conceptLabel, conceptStats } from '../engine/stats';

interface Props {
  cards: Map<string, CardState>;
  onPractice: (concept: string) => void;
  onOpenLernblatt: (section: string) => void;
  onBack: () => void;
}

/** Schwachstellen: Konzepte nach Fehlerquote und Lapses sortiert. */
export function Weakness({ cards, onPractice, onOpenLernblatt, onBack }: Props) {
  const stats = conceptStats(questions, cards);
  const title = new Map(topics.map((t) => [t.id, t.title]));

  return (
    <main class="screen weakness">
      <header class="session-bar">
        <button type="button" class="btn ghost small" onClick={onBack}>
          ← Zurück
        </button>
        <span class="progress-text">Schwachstellen</span>
      </header>

      {stats.length === 0 ? (
        <p class="hint">Noch keine Antworten. Die Liste füllt sich, sobald du Fragen beantwortet hast.</p>
      ) : (
        <ul class="weak-list">
          {stats.map((s) => (
            <li key={s.concept} class="weak-item">
              <div class="weak-head">
                <span class="weak-name">{conceptLabel(s.concept)}</span>
                <span class={`weak-rate ${s.errorRate >= 0.4 ? 'bad' : s.errorRate >= 0.2 ? 'mid' : 'ok'}`}>{Math.round(s.errorRate * 100)} %</span>
              </div>
              <div class="weak-meta">
                {s.module} · {title.get(s.module)} · {s.again}× Nochmal bei {s.reps} Antworten · {s.lapses} Lapses
                {s.leeches > 0 && <span class="chip warn">{s.leeches} hartnäckig</span>}
              </div>
              <span class="bar" aria-hidden="true">
                <span style={{ width: `${Math.round(s.errorRate * 100)}%` }} />
              </span>
              <div class="weak-actions">
                <button type="button" class="btn small" onClick={() => onPractice(s.concept)}>
                  Gezielt üben ({s.questionIds.length})
                </button>
                <button type="button" class="btn ghost small" onClick={() => onOpenLernblatt(s.section_ref)}>
                  📖 {s.section_ref.toUpperCase()}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
