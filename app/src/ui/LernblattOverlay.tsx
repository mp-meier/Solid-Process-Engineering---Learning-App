/** Lernblatt als Vollbild-Ebene über der Sitzung, damit der Sitzungsstand erhalten bleibt. */
export function LernblattOverlay({ section, onClose }: { section: string; onClose: () => void }) {
  const src = `lernblatt/index.html${section ? `#${section}` : ''}`;
  return (
    <div class="overlay" role="dialog" aria-modal="true" aria-label="Lernblatt">
      <header class="overlay-bar">
        <button type="button" class="btn small" onClick={onClose}>
          ← Zurück
        </button>
        <span>Lernblatt{section ? ` · ${section.toUpperCase()}` : ''}</span>
      </header>
      <iframe src={src} title="Lernblatt" />
    </div>
  );
}
