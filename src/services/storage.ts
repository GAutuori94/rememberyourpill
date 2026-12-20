import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Appointment, Medicine } from '../domain/types';
import { normalizeAppointment } from '../domain/calendar';

const KEYS = { medicines: 'rp.medicines.v1', appointments: 'rp.appointments.v1' } as const;

async function load<T>(key: string): Promise<T[]> {
  const raw = await AsyncStorage.getItem(key);
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error(`Dati corrotti per ${key}`);
  return parsed as T[];
}

export const loadMedicines = () => load<Medicine>(KEYS.medicines);
export const saveMedicines = (list: Medicine[]) => AsyncStorage.setItem(KEYS.medicines, JSON.stringify(list));
export const loadAppointments = async () =>
  (await load<Appointment>(KEYS.appointments)).map(normalizeAppointment);
export const saveAppointments = (list: Appointment[]) =>
  AsyncStorage.setItem(KEYS.appointments, JSON.stringify(list));

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
