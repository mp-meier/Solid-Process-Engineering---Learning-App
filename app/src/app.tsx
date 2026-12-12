import { useEffect, useState } from 'preact/hooks';
import type { CardState } from './engine/scheduler';
import type { Settings } from './engine/settings';
import { exportBackup } from './storage/backup';
import { loadState, saveSettings, type AppState } from './storage/db';
import { Home } from './ui/Home';
import { LernblattOverlay } from './ui/LernblattOverlay';
import { Session } from './ui/Session';
import { SettingsView } from './ui/SettingsView';
import { UpdateBanner } from './ui/UpdateBanner';

type View = 'home' | 'learn' | 'settings';

const viewFromHash = (): View => {
  const h = location.hash.replace(/^#\/?/, '');
  return h === 'lernen' ? 'learn' : h === 'einstellungen' ? 'settings' : 'home';
};

const hashFor: Record<View, string> = { home: '#/', learn: '#/lernen', settings: '#/einstellungen' };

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
    if (location.hash !== hashFor[v]) location.hash = hashFor[v];
    setView(v);
    window.scrollTo(0, 0);
  };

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
      {view === 'home' && (
        <Home
          cards={state.cards}
          settings={state.settings}
          lastBackupAt={state.lastBackupAt}
          onStart={() => go('learn')}
          onSettings={() => go('settings')}
          onLernblatt={() => setLernblatt('')}
          onBackupNow={backupNow}
          onSettingsChange={updateSettings}
        />
      )}
      {view === 'learn' && (
        <Session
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
          onExit={() => go('home')}
        />
      )}
      {view === 'settings' && (
        <SettingsView
          settings={state.settings}
          lastBackupAt={state.lastBackupAt}
          feedbackCount={state.feedbackCount}
          reviewCount={state.reviewCount}
          onChange={updateSettings}
          onBackupDone={() => void reload()}
          onImported={() => void reload()}
          onBack={() => go('home')}
        />
      )}
      {lernblatt !== undefined && <LernblattOverlay section={lernblatt} onClose={closeLernblatt} />}
      {toast && <div class="toast" role="status">{toast}</div>}
      <UpdateBanner />
    </>
  );
}
