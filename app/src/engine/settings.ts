export interface Settings {
  /** Prüfungstermin (YYYY-MM-DD). */
  examDate: string;
  /** Neue Fragen pro Tag. */
  newPerDay: number;
  /** Maximale Anzahl Fragen beim Start einer Sitzung (Wiederholungen aus Lernschritten kommen hinzu). */
  sessionSize: number;
  /** Nur diese Module (leer = alle). */
  moduleFilter: string[];
  /** Nur Fragen mit mindestens einem dieser Tags (leer = alle). */
  tagFilter: string[];
  theme: 'auto' | 'light' | 'dark';
  fontSize: 'normal' | 'large';
  /** Denkpause im Audio-Modus in Sekunden. */
  audioPause: number;
}

export const DEFAULT_SETTINGS: Settings = {
  examDate: '2027-02-10',
  newPerDay: 20,
  sessionSize: 15,
  moduleFilter: [],
  tagFilter: [],
  theme: 'auto',
  fontSize: 'normal',
  audioPause: 20,
};
