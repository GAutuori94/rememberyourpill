import type { Medicine } from './types';

export const HISTORY_KEEP_DAYS = 90;
export const HISTORY_SHOW_DAYS = 30;

export type DoseEntry = {
  medicineId: string;
  /** Nome al momento dell'assunzione: resta leggibile anche se il farmaco viene eliminato. */
  name: string;
  /** YYYY-MM-DD dell'occorrenza */
  day: string;
  /** HH:mm dell'occorrenza */
  time: string;
  takenAt: string;
  /** Unità scalate dalla scorta, da restituire se si toglie la spunta. */
  units: number;
};

export type DayItem = { medicineId: string; name: string; time: string; status: 'taken' | 'missing' | 'pending' };
export type HistoryDay = { day: string; items: DayItem[] };

const pad = (n: number) => String(n).padStart(2, '0');
export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const daysAgo = (now: Date, n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);

export function pruneHistory(history: DoseEntry[], now: Date): DoseEntry[] {
  const min = dayOf(daysAgo(now, HISTORY_KEEP_DAYS));
  return history.filter((e) => e.day >= min);
}

/** Un'assunzione per farmaco al giorno. Le dosi senza registrazione restano "non segnate", senza giudizi. */
export function buildHistory(
  meds: Medicine[],
  history: DoseEntry[],
  acks: Record<string, string>,
  now: Date,
  days = HISTORY_SHOW_DAYS,
): HistoryDay[] {
  const out: HistoryDay[] = [];
  for (let n = 0; n < days; n++) {
    const day = dayOf(daysAgo(now, n));
    const items: DayItem[] = history
      .filter((e) => e.day === day)
      .map((e) => ({ medicineId: e.medicineId, name: e.name, time: e.time, status: 'taken' }));
    for (const m of meds) {
      if (items.some((i) => i.medicineId === m.id)) continue;
      const at = new Date(`${day}T${m.time}:00`);
      const item = { medicineId: m.id, name: m.name, time: m.time };
      // Assunzioni segnate prima che esistesse lo storico.
      if (acks[m.id]?.startsWith(day)) {
        items.push({ ...item, status: 'taken' });
        continue;
      }
      const since = m.createdAt ? new Date(m.createdAt) : null;
      // Senza data di creazione (farmaci precedenti) si parte dalla prima assunzione registrata, altrimenti da oggi.
      const first = history.filter((e) => e.medicineId === m.id).map((e) => e.day).sort()[0] ?? dayOf(now);
      if (since ? at < since : day < first) continue;
      items.push({ ...item, status: at > now ? 'pending' : 'missing' });
    }
    if (items.length) out.push({ day, items: items.sort((a, b) => a.time.localeCompare(b.time)) });
  }
  return out;
}
