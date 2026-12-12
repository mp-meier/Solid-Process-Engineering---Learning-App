import { useEffect, useState } from 'preact/hooks';
import type { CardState } from './engine/scheduler';
import type { Settings } from './engine/settings';
import { exportBackup } from './storage/backup';
import { loadState, saveSettings, type AppState } from './storage/db';
import { AudioMode } from './ui/AudioMode';
import { Home } from './ui/Home';
import { LernblattOverlay } from './ui/LernblattOverlay';
import { Session } from './ui/Session';
import { SettingsView } from './ui/SettingsView';
import { UpdateBanner } from './ui/UpdateBanner';
import { Weakness } from './ui/Weakness';

type View = { name: 'home' } | { name: 'learn' } | { name: 'exam' } | { name: 'audio' } | { name: 'weak' } | { name: 'settings' } | { name: 'concept'; concept: string };

const ROUTES: Record<Exclude<View['name'], 'concept'>, string> = {
  home: '',
  learn: 'lernen',
  exam: 'pruefung',
  audio: 'audio',
  weak: 'schwachstellen',
  settings: 'einstellungen',
};

const viewFromHash = (): View => {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  if (h.startsWith('konzept/')) return { name: 'concept', concept: h.slice(8) };
  const entry = Object.entries(ROUTES).find(([, path]) => path === h);
  return { name: (entry?.[0] ?? 'home') as Exclude<View['name'], 'concept'> };
};

const hashFor = (v: View) => `#/${v.name === 'concept' ? `konzept/${encodeURIComponent(v.concept)}` : ROUTES[v.name]}`;

function applyAppearance(s: Settings) {
  const root = document.documentElement;
  root.dataset.theme = s.theme;
  root.dataset.font = s.fontSize;
}

export function App() {
  const [state, setState] = useState<AppState | undefined>();
  const [error, setError] = useState<string | undefined>();
  const [view, setView] = useState<View>(viewFromHash);
  const [lernblatt, setLernblatt] = useState<string | undefined>();
  const [toast, setToast] = useState<string | undefined>();

  const reload = () =>
    loadState()
      .then((s) => {
        applyAppearance(s.settings);
        setState(s);
      })
      .catch((e: Error) => setError(e.message));

  useEffect(() => {
    void reload();
    const onHash = () => setView(viewFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Zurück-Geste schließt das Lernblatt statt die Sitzung zu verlassen.
  useEffect(() => {
    if (lernblatt === undefined) return;
    history.pushState({ overlay: true }, '');
    const onPop = () => setLernblatt(undefined);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [lernblatt !== undefined]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(undefined), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const go = (v: View) => {
    const h = hashFor(v);
    if (location.hash !== h) location.hash = h;
    setView(v);
    window.scrollTo(0, 0);
  };
  const home = () => go({ name: 'home' });

  const closeLernblatt = () => {
    if (history.state?.overlay) history.back();
    else setLernblatt(undefined);
  };

  if (error) return <main class="screen"><p class="msg err">Speicher nicht verfügbar: {error}</p></main>;
  if (!state) return <main class="screen loading">Lade …</main>;

  const updateSettings = (settings: Settings) => {
    applyAppearance(settings);
    setState({ ...state, settings });
    void saveSettings(settings);
  };

  const backupNow = async () => {
    const r = await exportBackup();
    if (r !== 'cancelled') {
      setToast('Backup erstellt');
      void reload();
    }
  };

  return (
    <>
      {view.name === 'home' && (
        <Home
          cards={state.cards}
          settings={state.settings}
          lastBackupAt={state.lastBackupAt}
          onStart={() => go({ name: 'learn' })}
          onExam={() => go({ name: 'exam' })}
          onAudio={() => go({ name: 'audio' })}
          onWeakness={() => go({ name: 'weak' })}
          onSettings={() => go({ name: 'settings' })}
          onLernblatt={() => setLernblatt('')}
          onBackupNow={backupNow}
          onSettingsChange={updateSettings}
        />
      )}
      {(view.name === 'learn' || view.name === 'exam' || view.name === 'concept') && (
        <Session
          key={hashFor(view)}
          mode={view.name === 'learn' ? { kind: 'learn' } : view.name === 'exam' ? { kind: 'exam' } : { kind: 'concept', concept: view.concept }}
          cards={state.cards}
          boosted={state.boosted}
          settings={state.settings}
          onCardsChange={(cards: Map<string, CardState>, boosted: string[]) =>
            setState((s) => (s ? { ...s, cards, boosted, reviewCount: s.reviewCount + 1 } : s))
          }
          onOpenLernblatt={(section) => setLernblatt(section)}
          onFeedbackSaved={() => {
            setToast('Meldung gespeichert');
            setState((s) => (s ? { ...s, feedbackCount: s.feedbackCount + 1 } : s));
          }}
          onExit={home}
        />
      )}
      {view.name === 'audio' && <AudioMode settings={state.settings} onSettingsChange={updateSettings} onExit={home} />}
      {view.name === 'weak' && (
        <Weakness
          cards={state.cards}
          onPractice={(concept) => go({ name: 'concept', concept })}
          onOpenLernblatt={(section) => setLernblatt(section)}
          onBack={home}
        />
      )}
      {view.name === 'settings' && (
        <SettingsView
          settings={state.settings}
          lastBackupAt={state.lastBackupAt}
          feedbackCount={state.feedbackCount}
          reviewCount={state.reviewCount}
          onChange={updateSettings}
          onBackupDone={() => void reload()}
          onImported={() => void reload()}
          onBack={home}
        />
      )}
      {lernblatt !== undefined && <LernblattOverlay section={lernblatt} onClose={closeLernblatt} />}
      {toast && <div class="toast" role="status">{toast}</div>}
      <UpdateBanner />
    </>
  );
}
