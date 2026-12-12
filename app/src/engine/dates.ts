// Datumshilfen. Alle Tagesgrenzen beziehen sich auf die lokale Zeitzone des Geräts.

export const DAY_MS = 86_400_000;

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

/** Lokaler Tagesschlüssel YYYY-MM-DD. */
export function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Parst YYYY-MM-DD als lokales Datum (Mitternacht). */
export function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Ganze Kalendertage von heute bis zum Zieldatum (heute → 0, morgen → 1, Vergangenheit → negativ). */
export function daysUntil(target: string, now: Date): number {
  const diff = parseDayKey(target).getTime() - startOfDay(now).getTime();
  // Math.round gleicht Sommer-/Winterzeit-Sprünge (23 h / 25 h) aus.
  return Math.round(diff / DAY_MS);
}

export function addDays(d: Date, days: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + days);
  return r;
}
