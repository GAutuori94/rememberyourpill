import type { Appointment, Medicine, RingtoneId } from './types';
import { RINGTONES } from './ringtones';
import { REMINDER_OPTIONS } from './calendar';
import { REPEAT_OPTIONS } from './recurrence';

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export const MAX_TEXT = 80;

export function isValidTime(value: string): boolean {
  return TIME_RE.test(value);
}

export function parseTime(value: string): { hour: number; minute: number } {
  const m = TIME_RE.exec(value);
  if (!m) throw new Error(`Orario non valido: "${value}"`);
  return { hour: Number(m[1]), minute: Number(m[2]) };
}

export function isValidDate(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

export function isValidColor(value: string): boolean {
  return COLOR_RE.test(value);
}

function isRingtone(value: string): value is RingtoneId {
  return RINGTONES.some((r) => r.id === value);
}

function checkText(label: string, value: string | undefined, required: boolean, errors: string[]) {
  const v = (value ?? '').trim();
  if (required && v.length === 0) errors.push(`${label} obbligatorio`);
  if (v.length > MAX_TEXT) errors.push(`${label} troppo lungo (max ${MAX_TEXT})`);
}

/** Quantità a quarti di compressa. */
const isQuantity = (v: number, min: number, max: number) => v >= min && v <= max && Number.isInteger(v * 4);

export function validateMedicine(m: Pick<Medicine, 'name' | 'dosage' | 'time' | 'ringtone' | 'stock' | 'perDose'>): string[] {
  const errors: string[] = [];
  checkText('Nome farmaco', m.name, true, errors);
  checkText('Dosaggio', m.dosage, false, errors);
  if (!isValidTime(m.time)) errors.push('Orario non valido (HH:mm)');
  if (!isRingtone(m.ringtone)) errors.push('Suoneria non valida');
  if (m.stock !== undefined && !isQuantity(m.stock, 0, 9999)) errors.push('Scorta non valida (0–9999)');
  if (m.perDose !== undefined && !isQuantity(m.perDose, 0.25, 20)) errors.push('Quantità per dose non valida (0,25–20)');
  return errors;
}

export function validateAppointment(
  a: Pick<Appointment, 'doctorType' | 'date' | 'time' | 'labelName' | 'labelColor' | 'reminderMinutes' | 'repeat'>,
): string[] {
  const errors: string[] = [];
  checkText('Tipo di medico', a.doctorType, true, errors);
  checkText('Etichetta', a.labelName, false, errors);
  if (!isValidDate(a.date)) errors.push('Data non valida (YYYY-MM-DD)');
  if (!isValidTime(a.time)) errors.push('Orario non valido (HH:mm)');
  if (!isValidColor(a.labelColor)) errors.push('Colore etichetta non valido');
  if (!REMINDER_OPTIONS.some((o) => o.minutes === a.reminderMinutes)) errors.push('Anticipo promemoria non valido');
  if (!REPEAT_OPTIONS.some((o) => o.value === a.repeat)) errors.push('Ripetizione non valida');
  return errors;
}
