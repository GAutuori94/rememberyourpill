import type { Appointment, Repeat } from './types';

/** Istante del promemoria (ora locale del dispositivo). */
/** Valore di `reminderMinutes` per il promemoria esattamente all'orario dell'appuntamento (0 resta "nessun promemoria", per i dati già salvati). */
export const REMINDER_AT_TIME = -1;

export function reminderDate(date: string, time: string, minutesBefore: number): Date {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(y, mo - 1, d, h, mi - Math.max(0, minutesBefore), 0, 0);
}

export const REPEAT_OPTIONS: { value: Repeat; label: string; summary: string }[] = [
  { value: 'none', label: 'Mai', summary: '' },
  { value: 'daily', label: 'Ogni giorno', summary: 'Si ripete ogni giorno' },
  { value: 'weekly', label: 'Ogni settimana', summary: 'Si ripete ogni settimana' },
  { value: 'monthly', label: 'Ogni mese', summary: 'Si ripete ogni mese' },
  { value: 'yearly', label: 'Ogni anno', summary: 'Si ripete ogni anno' },
];

/**
 * Le notifiche una tantum non si ripetono da sole: se ne pianifica una finestra di occorrenze
 * future (limite di notifiche pendenti su iOS) che viene rinnovata a ogni avvio dell'app.
 */
export const REMINDER_WINDOW: Record<Repeat, number> = { none: 1, daily: 14, weekly: 8, monthly: 6, yearly: 2 };

const MS_DAY = 86_400_000;

function parse(ymd: string): { y: number; m: number; d: number } {
  const [y, m, d] = ymd.split('-').map(Number);
  return { y, m: m - 1, d };
}

function format(y: number, m: number, d: number): string {
  const dt = new Date(Date.UTC(y, m, d));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

/** n-esima occorrenza (0 = data iniziale). Mensile/annuale: se il giorno non esiste nel mese si usa l'ultimo (31 → 30/28, 29 feb → 28 feb). */
export function nthOccurrence(start: string, repeat: Repeat, n: number): string {
  const { y, m, d } = parse(start);
  switch (repeat) {
    case 'none':
      if (n !== 0) throw new Error('Appuntamento non ripetuto');
      return start;
    case 'daily':
      return format(y, m, d + n);
    case 'weekly':
      return format(y, m, d + 7 * n);
    case 'monthly': {
      const idx = m + n;
      const ty = y + Math.floor(idx / 12);
      const tm = ((idx % 12) + 12) % 12;
      return format(ty, tm, Math.min(d, daysInMonth(ty, tm)));
    }
    case 'yearly': {
      const ty = y + n;
      return format(ty, m, Math.min(d, daysInMonth(ty, m)));
    }
  }
}

/** Stima per difetto del primo indice n utile per arrivare a `target`, per non iterare dall'inizio. */
function startIndex(start: string, repeat: Repeat, target: string): number {
  const s = parse(start);
  const t = parse(target);
  const days = Math.floor((Date.UTC(t.y, t.m, t.d) - Date.UTC(s.y, s.m, s.d)) / MS_DAY);
  const est =
    repeat === 'daily' ? days
    : repeat === 'weekly' ? Math.floor(days / 7)
    : repeat === 'monthly' ? (t.y - s.y) * 12 + (t.m - s.m) - 1
    : repeat === 'yearly' ? t.y - s.y - 1
    : 0;
  return Math.max(0, est);
}

const MAX_ITERATIONS = 1000;

/** Date (YYYY-MM-DD) in cui l'appuntamento cade nell'intervallo [from, to] estremi inclusi. */
export function occurrencesInRange(a: Pick<Appointment, 'date' | 'repeat'>, from: string, to: string): string[] {
  if (a.repeat === 'none') return a.date >= from && a.date <= to ? [a.date] : [];
  const out: string[] = [];
  for (let n = startIndex(a.date, a.repeat, from), i = 0; i < MAX_ITERATIONS; n++, i++) {
    const day = nthOccurrence(a.date, a.repeat, n);
    if (day > to) break;
    if (day >= from) out.push(day);
  }
  return out;
}

export function occursOn(a: Pick<Appointment, 'date' | 'repeat'>, day: string): boolean {
  return occurrencesInRange(a, day, day).length > 0;
}

/** Prossimi `count` istanti di promemoria successivi a `now`. */
export function upcomingReminders(
  a: Pick<Appointment, 'date' | 'time' | 'repeat' | 'reminderMinutes'>,
  now: Date,
  count = REMINDER_WINDOW[a.repeat],
): Date[] {
  if (a.reminderMinutes === 0) return [];
  const out: Date[] = [];
  if (a.repeat === 'none') {
    const at = reminderDate(a.date, a.time, a.reminderMinutes);
    return at.getTime() > now.getTime() ? [at] : [];
  }
  const today = format(now.getFullYear(), now.getMonth(), now.getDate());
  // -2: il promemoria può anticipare di un giorno l'occorrenza, che quindi potrebbe essere ancora futura.
  const first = Math.max(0, startIndex(a.date, a.repeat, today) - 2);
  for (let n = first, i = 0; out.length < count && i < MAX_ITERATIONS; n++, i++) {
    const at = reminderDate(nthOccurrence(a.date, a.repeat, n), a.time, a.reminderMinutes);
    if (at.getTime() > now.getTime()) out.push(at);
  }
  return out;
}
