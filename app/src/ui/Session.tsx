import { useMemo, useState } from 'preact/hooks';
import { questions, questionsById } from '../content';
import { formatInterval, GRADES, isLeech, previewIntervals, Rating, RATING_LABELS, review, type CardState, type Grade } from '../engine/scheduler';
import { afterAnswer, buildQueue } from '../engine/session';
import type { Settings } from '../engine/settings';
import type { ClozeQuestion, McQuestion, OralQuestion, Question } from '../model';
import { saveBoosted, saveReview } from '../storage/db';
import { ClozeView } from '../types/ClozeView';
import type { AnswerResult } from '../types/common';
import { McView } from '../types/McView';
import { OralView } from '../types/OralView';
import { FeedbackDialog } from './FeedbackDialog';
import { Tex } from './tex';

const TYPE_LABELS: Record<Question['type'], string> = {
  mc: 'Multiple Choice',
  cloze_formula: 'Lückenformel',
  oral: 'Mündlich erklären',
  match: 'Zuordnen',
  order: 'Sortieren',
  numeric: 'Rechnen',
  graph: 'Grafik',
};

interface Props {
  cards: Map<string, CardState>;
  boosted: string[];
  settings: Settings;
  onCardsChange: (cards: Map<string, CardState>, boosted: string[]) => void;
  onOpenLernblatt: (section: string) => void;
  onFeedbackSaved: () => void;
  onExit: () => void;
}

interface Stats {
  answered: number;
  again: number;
}

export function Session({ cards, boosted, settings, onCardsChange, onOpenLernblatt, onFeedbackSaved, onExit }: Props) {
  // Warteschlange einmal beim Start bilden; danach steuert afterAnswer die Reihenfolge.
  const [queue, setQueue] = useState<string[]>(() => buildQueue(questions, cards, settings, new Date(), boosted));
  const [turn, setTurn] = useState(0);
  const [stats, setStats] = useState<Stats>({ answered: 0, again: 0 });
  const [busy, setBusy] = useState(false);

  const current = queue.length ? questionsById.get(queue[0]) : undefined;

  if (!current) {
    return (
      <main class="screen done">
        <h1>{stats.answered ? 'Sitzung beendet' : 'Nichts fällig'}</h1>
        {stats.answered > 0 ? (
          <p>
            {stats.answered} Antworten, davon {stats.answered - stats.again} ohne „Nochmal“.
          </p>
        ) : (
          <p>Für die gewählten Filter ist gerade nichts fällig.</p>
        )}
        <button type="button" class="btn primary block" onClick={onExit}>
          Zur Startseite
        </button>
      </main>
    );
  }

  const rate = async (q: Question, rating: Grade, result: AnswerResult) => {
    if (busy) return;
    setBusy(true);
    const now = new Date();
    const prev = cards.get(q.id);
    const { next, log } = review(q.id, prev, rating, now, settings.examDate, { responseMs: result.responseMs, correct: result.correct });
    await saveReview(next, log);

    const nextCards = new Map(cards);
    nextCards.set(q.id, next);
    const out = afterAnswer(q, queue.slice(1), next, rating, now, questions, nextCards, settings);

    let nextBoosted = boosted.filter((id) => id !== q.id);
    if (out.siblingId && !nextBoosted.includes(out.siblingId)) nextBoosted = [...nextBoosted, out.siblingId];
    if (nextBoosted.join() !== boosted.join()) await saveBoosted(nextBoosted);

    onCardsChange(nextCards, nextBoosted);
    setStats((s) => ({ answered: s.answered + 1, again: s.again + (rating === Rating.Again ? 1 : 0) }));
    setQueue(out.queue);
    setTurn((t) => t + 1);
    setBusy(false);
  };

  return (
    <main class="screen session">
      <header class="session-bar">
        <button type="button" class="btn ghost small" onClick={onExit} aria-label="Sitzung beenden">
          ✕ Beenden
        </button>
        <span class="progress-text">
          {stats.answered} erledigt · {queue.length} offen
        </span>
      </header>
      <QuestionCard
        key={`${current.id}-${turn}`}
        q={current}
        card={cards.get(current.id)}
        settings={settings}
        onRate={rate}
        onOpenLernblatt={onOpenLernblatt}
        onFeedbackSaved={onFeedbackSaved}
      />
    </main>
  );
}

interface CardProps {
  q: Question;
  card: CardState | undefined;
  settings: Settings;
  onRate: (q: Question, rating: Grade, result: AnswerResult) => void;
  onOpenLernblatt: (section: string) => void;
  onFeedbackSaved: () => void;
}

function QuestionCard({ q, card, settings, onRate, onOpenLernblatt, onFeedbackSaved }: CardProps) {
  const [result, setResult] = useState<AnswerResult | undefined>();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const leech = isLeech(card);
  const isNewCard = !card;

  return (
    <article class="card">
      <div class="meta">
        <span class="chip">{q.section_ref.toUpperCase().replace(/^([A-Z])/, '$1·')}</span>
        <span class="chip">{TYPE_LABELS[q.type]}</span>
        {isNewCard && <span class="chip accent">neu</span>}
        {q.review === 'draft' && <span class="chip warn" title="Inhalt noch nicht freigegeben">Entwurf</span>}
      </div>

      {leech && (
        <div class="banner leech">
          <strong>Hartnäckige Frage</strong> ({card!.lapses}× vergessen). Lies den Abschnitt nach, bevor du antwortest.
          <button type="button" class="btn small" onClick={() => onOpenLernblatt(q.section_ref)}>
            Lernblatt {q.section_ref.toUpperCase()}
          </button>
        </div>
      )}

      <h2 class="prompt">
        <Tex text={q.prompt} />
      </h2>

      <TypeBody q={q} onResult={setResult} />

      {result && (
        <section class="after" aria-live="polite">
          {result.correct !== undefined && (
            <p class={`verdict ${result.correct ? 'ok' : 'bad'}`}>{result.correct ? 'Richtig' : 'Nicht ganz'}</p>
          )}
          <div class="explanation">
            <Tex text={q.explanation} />
          </div>
          <p class="source">Quelle: {q.source}</p>
          <div class="after-links">
            <button type="button" class="btn ghost small" onClick={() => onOpenLernblatt(q.section_ref)}>
              📖 Im Lernblatt nachlesen
            </button>
            <button type="button" class="btn ghost small" onClick={() => setFeedbackOpen(true)}>
              ⚑ Frage fehlerhaft / unklar
            </button>
          </div>
          <RatingBar card={card} settings={settings} suggested={result.suggested} onRate={(g) => onRate(q, g, result)} />
        </section>
      )}

      {!result && (
        <div class="pre-links">
          <button type="button" class="btn ghost small" onClick={() => setFeedbackOpen(true)}>
            ⚑ Frage fehlerhaft / unklar
          </button>
        </div>
      )}

      {feedbackOpen && (
        <FeedbackDialog
          q={q}
          onClose={(saved) => {
            setFeedbackOpen(false);
            if (saved) onFeedbackSaved();
          }}
        />
      )}
    </article>
  );
}

function TypeBody({ q, onResult }: { q: Question; onResult: (r: AnswerResult) => void }) {
  switch (q.type) {
    case 'mc':
      return <McView q={q as McQuestion} onResult={onResult} />;
    case 'cloze_formula':
      return <ClozeView q={q as ClozeQuestion} onResult={onResult} />;
    case 'oral':
      return <OralView q={q as OralQuestion} onResult={onResult} />;
    default:
      return <p class="hint">Dieser Fragetyp kommt in Phase 2.</p>;
  }
}

function RatingBar({ card, settings, suggested, onRate }: { card: CardState | undefined; settings: Settings; suggested: Grade; onRate: (g: Grade) => void }) {
  const now = useMemo(() => new Date(), []);
  const previews = useMemo(() => previewIntervals(card, now, settings.examDate), [card, now, settings.examDate]);
  return (
    <div class="rating-bar" role="group" aria-label="Bewertung">
      {GRADES.map((g) => (
        <button type="button" key={g} class={`rate rate-${g} ${g === suggested ? 'is-suggested' : ''}`} onClick={() => onRate(g)}>
          <span class="rate-label">{RATING_LABELS[g]}</span>
          <span class="rate-interval">{formatInterval(previews[g], now)}</span>
          {g === suggested && <span class="rate-hint">Vorschlag</span>}
        </button>
      ))}
    </div>
  );
}
