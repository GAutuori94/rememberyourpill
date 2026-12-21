import type { Appointment } from './types';
import { REMINDER_AT_TIME, occurrencesInRange, occursOn } from './recurrence';

export const LABEL_COLORS = ['#D32F2F', '#E65100', '#F9A825', '#2E7D32', '#00838F', '#1565C0', '#6A1B9A', '#AD1457'];

export const REMINDER_OPTIONS = [
  { minutes: 0, label: 'Nessuno' },
  { minutes: REMINDER_AT_TIME, label: "All'orario dell'appuntamento" },
  { minutes: 30, label: '30 minuti prima' },
  { minutes: 60, label: '1 ora prima' },
  { minutes: 1440, label: '1 giorno prima' },
];
export const DEFAULT_REMINDER_MINUTES = 60;

export { reminderDate } from './recurrence';

export type MarkedDates = Record<
  string,
  { dots: { key: string; color: string }[]; selected?: boolean }
>;

export function sortAppointments(list: Appointment[]): Appointment[] {
  return [...list].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

/** Appuntamenti che cadono nel giorno indicato, comprese le occorrenze delle serie ripetute. */
export function appointmentsOn(list: Appointment[], date: string): Appointment[] {
  return sortByTime(list.filter((a) => occursOn(a, date)));
}

const sortByTime = (list: Appointment[]) => [...list].sort((a, b) => a.time.localeCompare(b.time) || a.id.localeCompare(b.id));

/** Un pallino colorato per occorrenza nell'intervallo visibile (max 3 per giorno, limite del componente calendario). */
export function buildMarkedDates(list: Appointment[], selected: string, from: string, to: string): MarkedDates {
  const marks: MarkedDates = {};
  for (const a of sortByTime(list)) {
    for (const day of occurrencesInRange(a, from, to)) {
      const m = (marks[day] ??= { dots: [] });
      if (m.dots.length < 3) m.dots.push({ key: a.id, color: a.labelColor });
    }
  }
  const sel = (marks[selected] ??= { dots: [] });
  sel.selected = true;
  return marks;
}

/** Garantisce i campi introdotti dopo la prima versione nei dati già salvati. */
export function normalizeAppointment(raw: Partial<Appointment> & Pick<Appointment, 'id'>): Appointment {
  return {
    doctorType: '',
    date: '',
    time: '00:00',
    labelName: '',
    labelColor: LABEL_COLORS[5],
    reminderMinutes: 0,
    repeat: 'none',
    notificationIds: [],
    ...raw,
  };
}

/** Data per l'utente: "2026-12-20" → "20/12/2026". Il formato interno resta ISO. */
export function formatDate(ymd: string): string {
  const [y, m, d] = ymd.split('-');
  return `${d}/${m}/${y}`;
}
