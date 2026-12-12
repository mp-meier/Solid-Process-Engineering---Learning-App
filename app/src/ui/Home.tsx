import { allTags, questions, topics } from '../content';
import { daysUntil, parseDayKey } from '../engine/dates';
import { isLeech, type CardState } from '../engine/scheduler';
import { dueSummary, EXAM_MODE_DAYS, isNew } from '../engine/session';
import type { Settings } from '../engine/settings';
import { SUPPORTED_TYPES } from '../model';
import { backupOverdue } from '../storage/backup';

interface Props {
  cards: Map<string, CardState>;
  settings: Settings;
  lastBackupAt?: string;
  onStart: () => void;
  onExam: () => void;
  onAudio: () => void;
  onWeakness: () => void;
  onSettings: () => void;
  onLernblatt: () => void;
  onBackupNow: () => void;
  onSettingsChange: (s: Settings) => void;
}

const fmtDate = (key: string) => parseDayKey(key).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

export function Home({ cards, settings, lastBackupAt, onStart, onExam, onAudio, onWeakness, onSettings, onLernblatt, onBackupNow, onSettingsChange }: Props) {
  const now = new Date();
  const days = daysUntil(settings.examDate, now);
  const due = dueSummary(questions, cards, settings, now);
  const total = due.reviews + due.newToday;
  const playable = questions.filter((q) => SUPPORTED_TYPES.has(q.type));
  const leeches = playable.filter((q) => isLeech(cards.get(q.id))).length;
  const showBackup = backupOverdue(lastBackupAt, cards.size > 0, now);
  const modulesWithQuestions = topics.filter((t) => playable.some((q) => q.module === t.id));

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <main class="screen home">
      <header class="home-head">
        <p class="eyebrow">Solid Process Engineering</p>
        <h1>Lernen</h1>
      </header>

      <section class="countdown">
        {days > 0 ? (
          <>
            <span class="big">{days}</span>
            <span>
              Tage bis zur Prüfung
              <br />
              <small>{fmtDate(settings.examDate)}</small>
            </span>
          </>
        ) : (
          <span>{days === 0 ? 'Heute ist Prüfungstag. Viel Erfolg!' : `Prüfung am ${fmtDate(settings.examDate)}`}</span>
        )}
      </section>

      {showBackup && (
        <div class="banner backup">
          <span>{lastBackupAt ? 'Das letzte Backup ist älter als 7 Tage.' : 'Noch kein Backup des Lernstands.'}</span>
          <button type="button" class="btn small" onClick={onBackupNow}>
            Jetzt sichern
          </button>
        </div>
      )}

      {days >= 0 && days <= EXAM_MODE_DAYS && (
        <div class="banner exam">
          <span>Die letzten {EXAM_MODE_DAYS} Tage: Übe vor allem frei im Prüfungsmodus.</span>
          <button type="button" class="btn small primary" onClick={onExam}>
            Prüfungsmodus
          </button>
        </div>
      )}

      <section class="due">
        <p class="due-title">Heute fällig</p>
        <p class="due-count">{total}</p>
        <p class="due-split">
          {due.reviews} Wiederholungen · {due.newToday} neu
          {leeches > 0 && <> · {leeches} hartnäckig</>}
        </p>
        <button type="button" class="btn primary block xl" onClick={onStart} disabled={total === 0}>
          {total === 0 ? 'Für heute erledigt' : 'Lernen'}
        </button>
      </section>

      <section class="modes">
        <button type="button" class="mode-btn" onClick={onExam}>
          <strong>🎓 Prüfungsmodus</strong>
          <span>nur mündlich, zufällig, mit Nachfragen</span>
        </button>
        <button type="button" class="mode-btn" onClick={onWeakness}>
          <strong>📉 Schwachstellen</strong>
          <span>Konzepte nach Fehlerquote</span>
        </button>
        <button type="button" class="mode-btn" onClick={onAudio}>
          <strong>🔊 Audio-Modus</strong>
          <span>freihändig: Frage, Pause, Musterantwort</span>
        </button>
      </section>

      <section class="filters">
        <p class="label">Module</p>
        <div class="chips">
          {modulesWithQuestions.map((t) => (
            <button
              type="button"
              key={t.id}
              class={`chip toggle ${settings.moduleFilter.includes(t.id) ? 'is-on' : ''}`}
              aria-pressed={settings.moduleFilter.includes(t.id)}
              onClick={() => onSettingsChange({ ...settings, moduleFilter: toggle(settings.moduleFilter, t.id) })}
            >
              {t.id} · {t.title}
            </button>
          ))}
        </div>
        {allTags.length > 0 && (
          <>
            <p class="label">Tags</p>
            <div class="chips">
              {allTags.map((tag) => (
                <button
                  type="button"
                  key={tag}
                  class={`chip toggle ${settings.tagFilter.includes(tag) ? 'is-on' : ''}`}
                  aria-pressed={settings.tagFilter.includes(tag)}
                  onClick={() => onSettingsChange({ ...settings, tagFilter: toggle(settings.tagFilter, tag) })}
                >
                  {tag}
                </button>
              ))}
            </div>
          </>
        )}
        {(settings.moduleFilter.length > 0 || settings.tagFilter.length > 0) && (
          <button type="button" class="btn ghost small" onClick={() => onSettingsChange({ ...settings, moduleFilter: [], tagFilter: [] })}>
            Filter zurücksetzen
          </button>
        )}
      </section>

      <section class="coverage">
        <p class="label">Abdeckung pro Modul</p>
        <ul>
          {topics.map((t) => {
            const qs = playable.filter((q) => q.module === t.id);
            const seen = qs.filter((q) => !isNew(cards.get(q.id))).length;
            const pct = qs.length ? Math.round((100 * seen) / qs.length) : 0;
            return (
              <li key={t.id} class={qs.length ? '' : 'is-empty'}>
                <span class="cov-id">{t.id}</span>
                <span class="cov-title">{t.title}</span>
                <span class="cov-num">{qs.length ? `${seen}/${qs.length}` : t.status === 'planned' ? 'geplant' : '–'}</span>
                <span class="bar" aria-hidden="true">
                  <span style={{ width: `${pct}%` }} />
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <nav class="home-nav">
        <button type="button" class="btn ghost" onClick={onLernblatt}>
          📖 Lernblatt
        </button>
        <button type="button" class="btn ghost" onClick={onSettings}>
          ⚙ Einstellungen &amp; Backup
        </button>
      </nav>
    </main>
  );
}
