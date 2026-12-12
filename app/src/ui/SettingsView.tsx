import { useRef, useState } from 'preact/hooks';
import type { Settings } from '../engine/settings';
import { exportBackup, parseBackup, restoreBackup } from '../storage/backup';
import { appIssueUrl, REPO_URL } from '../feedback/issue';

interface Props {
  settings: Settings;
  lastBackupAt?: string;
  feedbackCount: number;
  reviewCount: number;
  onChange: (s: Settings) => void;
  onBackupDone: () => void;
  onImported: () => void;
  onBack: () => void;
}

const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : 'noch nie');

export function SettingsView({ settings, lastBackupAt, feedbackCount, reviewCount, onChange, onBackupDone, onImported, onBack }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | undefined>();
  const [appFb, setAppFb] = useState('');

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => onChange({ ...settings, [key]: value });
  const clampInt = (v: string, min: number, max: number, fallback: number) => {
    const n = Number.parseInt(v, 10);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };

  const doExport = async () => {
    try {
      const r = await exportBackup();
      if (r === 'cancelled') return;
      setMsg({ kind: 'ok', text: r === 'shared' ? 'Backup zum Speichern übergeben.' : 'Backup heruntergeladen.' });
      onBackupDone();
    } catch (e) {
      setMsg({ kind: 'err', text: `Export fehlgeschlagen: ${(e as Error).message}` });
    }
  };

  const doImport = async (file: File) => {
    try {
      const backup = parseBackup(await file.text());
      const when = backup.exportedAt ? fmt(backup.exportedAt) : 'unbekannt';
      const ok = confirm(
        `Backup vom ${when} mit ${backup.cards.length} Karten und ${backup.reviews.length} Antworten einspielen?\n\nDer aktuelle Lernstand auf diesem Gerät wird dabei ersetzt.`,
      );
      if (!ok) return;
      await restoreBackup(backup);
      setMsg({ kind: 'ok', text: 'Backup eingespielt.' });
      onImported();
    } catch (e) {
      setMsg({ kind: 'err', text: (e as Error).message });
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  return (
    <main class="screen settings">
      <header class="session-bar">
        <button type="button" class="btn ghost small" onClick={onBack}>
          ← Zurück
        </button>
        <span class="progress-text">Einstellungen</span>
      </header>

      <section class="group">
        <h2>Backup</h2>
        <p class="hint">
          Der Lernstand liegt nur auf diesem Gerät. Sichere ihn regelmäßig, z. B. in iCloud Drive oder Google Drive. Gemeldete Fragen
          werden mitexportiert.
        </p>
        <dl class="facts">
          <dt>Letztes Backup</dt>
          <dd>{fmt(lastBackupAt)}</dd>
          <dt>Antworten gesamt</dt>
          <dd>{reviewCount}</dd>
          <dt>Gemeldete Fragen</dt>
          <dd>{feedbackCount}</dd>
        </dl>
        <button type="button" class="btn primary block" onClick={doExport}>
          Backup exportieren
        </button>
        <button type="button" class="btn block" onClick={() => fileInput.current?.click()}>
          Backup importieren …
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = (e.target as HTMLInputElement).files?.[0];
            if (f) void doImport(f);
          }}
        />
        {msg && <p class={`msg ${msg.kind}`}>{msg.text}</p>}
      </section>

      <section class="group">
        <h2>Feedback zur App</h2>
        <p class="hint">Änderungswunsch oder Fehler, der keine einzelne Frage betrifft. Öffnet ein vorausgefülltes GitHub-Issue.</p>
        <textarea rows={3} placeholder="Was soll sich ändern?" value={appFb} onInput={(e) => setAppFb((e.target as HTMLTextAreaElement).value)} />
        <button
          type="button"
          class="btn primary block"
          disabled={!appFb.trim()}
          onClick={() => {
            window.open(appIssueUrl(appFb.trim(), __APP_VERSION__), '_blank', 'noopener');
            setAppFb('');
          }}
        >
          An GitHub senden
        </button>
        <a class="btn block" href={`${REPO_URL}/issues?q=is%3Aissue+label%3Afeedback`} target="_blank" rel="noopener">
          Offene Meldungen ansehen
        </a>
      </section>

      <section class="group">
        <h2>Lernen</h2>
        <label class="field">
          <span>Neue Fragen pro Tag</span>
          <input type="number" inputMode="numeric" min={0} max={200} value={settings.newPerDay} onChange={(e) => set('newPerDay', clampInt((e.target as HTMLInputElement).value, 0, 200, 20))} />
        </label>
        <label class="field">
          <span>Fragen pro Sitzung</span>
          <input type="number" inputMode="numeric" min={3} max={100} value={settings.sessionSize} onChange={(e) => set('sessionSize', clampInt((e.target as HTMLInputElement).value, 3, 100, 15))} />
        </label>
        <label class="field">
          <span>Prüfungstermin</span>
          <input type="date" value={settings.examDate} onChange={(e) => (e.target as HTMLInputElement).value && set('examDate', (e.target as HTMLInputElement).value)} />
        </label>
        <p class="hint">Intervalle werden auf die Hälfte der verbleibenden Tage bis zur Prüfung gedeckelt.</p>
      </section>

      <section class="group">
        <h2>Darstellung</h2>
        <p class="label">Farbschema</p>
        <div class="segmented">
          {(['auto', 'light', 'dark'] as const).map((t) => (
            <button type="button" key={t} class={settings.theme === t ? 'is-on' : ''} onClick={() => set('theme', t)}>
              {t === 'auto' ? 'System' : t === 'light' ? 'Hell' : 'Dunkel'}
            </button>
          ))}
        </div>
        <p class="label">Schriftgröße</p>
        <div class="segmented">
          {(['normal', 'large'] as const).map((f) => (
            <button type="button" key={f} class={settings.fontSize === f ? 'is-on' : ''} onClick={() => set('fontSize', f)}>
              {f === 'normal' ? 'Normal' : 'Groß'}
            </button>
          ))}
        </div>
      </section>

      <p class="version">Version {__APP_VERSION__}</p>
    </main>
  );
}
