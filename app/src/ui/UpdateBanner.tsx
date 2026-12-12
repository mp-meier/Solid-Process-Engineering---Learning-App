import { useEffect, useState } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';

let updateSW: ((reload?: boolean) => Promise<void>) | undefined;

/** Zeigt einen Hinweis, wenn eine neue Version (z. B. neue Fragen) bereitliegt. Neu laden erst auf Knopfdruck. */
export function UpdateBanner() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);

  useEffect(() => {
    if (import.meta.env.DEV) return;
    updateSW = registerSW({
      onNeedRefresh: () => setNeedRefresh(true),
      onOfflineReady: () => {
        setOfflineReady(true);
        setTimeout(() => setOfflineReady(false), 3000);
      },
    });
  }, []);

  if (needRefresh) {
    return (
      <div class="update-banner" role="status">
        <span>Neue Version verfügbar.</span>
        <button type="button" class="btn small primary" onClick={() => void updateSW?.(true)}>
          Neu laden
        </button>
      </div>
    );
  }
  if (offlineReady) return <div class="toast" role="status">Offline bereit</div>;
  return null;
}
