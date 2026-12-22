/**
 * Dopo l'orario del farmaco la suoneria si ripete ogni minuto (FOLLOW_UP_COUNT volte) finché l'utente
 * non segna il farmaco come "assunta". expo-notifications non può far suonare una notifica all'infinito:
 * le ripetizioni sono notifiche già pianificate, che l'app annulla quando si flagga "assunta".
 */
export const FOLLOW_UP_COUNT = 30;
export const FOLLOW_UP_INTERVAL_MIN = 1;
/** Oltre questa durata dall'orario il farmaco non è più considerato "in allarme" (ripetizioni finite). */
export const ALARM_WINDOW_MIN = FOLLOW_UP_COUNT * FOLLOW_UP_INTERVAL_MIN + 1;

const MS_MIN = 60_000;
const pad = (n: number) => String(n).padStart(2, '0');

function atTime(day: Date, time: string): Date {
  const [h, m] = time.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, 0, 0);
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Identifica una singola occorrenza giornaliera, es. "2027-01-10T08:00". */
export function occurrenceKey(occ: Date): string {
  return `${occ.getFullYear()}-${pad(occ.getMonth() + 1)}-${pad(occ.getDate())}T${pad(occ.getHours())}:${pad(occ.getMinutes())}`;
}

export function followUpsOf(occ: Date): Date[] {
  return Array.from({ length: FOLLOW_UP_COUNT }, (_, i) => new Date(occ.getTime() + (i + 1) * FOLLOW_UP_INTERVAL_MIN * MS_MIN));
}

/** Occorrenza in corso (orario già passato, finestra non scaduta) e non ancora segnata come assunta. */
export function activeOccurrence(time: string, now: Date, takenKey?: string): Date | null {
  for (const day of [now, addDays(now, -1)]) {
    const occ = atTime(day, time);
    const elapsed = now.getTime() - occ.getTime();
    if (elapsed >= 0 && elapsed < ALARM_WINDOW_MIN * MS_MIN && occurrenceKey(occ) !== takenKey) return occ;
  }
  return null;
}

/** Prossima occorrenza strettamente successiva a `now`. */
export function nextOccurrence(time: string, now: Date): Date {
  const today = atTime(now, time);
  return today.getTime() > now.getTime() ? today : atTime(addDays(now, 1), time);
}

/**
 * Occorrenza a cui si riferisce la casella "assunta": quella già scattata più recente se la sua finestra è ancora
 * aperta, altrimenti quella di oggi (anche se futura: si può segnare in anticipo).
 */
export function currentOccurrence(time: string, now: Date): Date {
  const today = atTime(now, time);
  if (now.getTime() >= today.getTime()) return today;
  const yesterday = atTime(addDays(now, -1), time);
  return now.getTime() - yesterday.getTime() < ALARM_WINDOW_MIN * MS_MIN ? yesterday : today;
}

export const isTaken = (time: string, now: Date, takenKey?: string) => takenKey === occurrenceKey(currentOccurrence(time, now));

/** L'occorrenza di oggi ancora futura ma già segnata "assunta": il suo allarme va saltato. */
export function skippedOccurrence(time: string, now: Date, takenKey?: string): Date | null {
  const today = atTime(now, time);
  return today.getTime() > now.getTime() && occurrenceKey(today) === takenKey ? today : null;
}

/** Ripetizioni da avere in coda: le residue dell'occorrenza in corso e quelle della prossima, se non già assunta. */
export function pendingFollowUps(time: string, now: Date, takenKey?: string): Date[] {
  const out: Date[] = [];
  const active = activeOccurrence(time, now, takenKey);
  if (active) out.push(...followUpsOf(active).filter((d) => d.getTime() > now.getTime()));
  let next = nextOccurrence(time, now);
  if (occurrenceKey(next) === takenKey) next = nextOccurrence(time, next); // già assunta in anticipo: si passa a domani
  out.push(...followUpsOf(next));
  return out;
}
