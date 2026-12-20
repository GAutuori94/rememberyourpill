import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Appointment, Medicine } from '../domain/types';
import { normalizeAppointment } from '../domain/calendar';

const KEYS = { medicines: 'rp.medicines.v1', appointments: 'rp.appointments.v1', acks: 'rp.acks.v1' } as const;

async function load<T>(key: string): Promise<T[]> {
  const raw = await AsyncStorage.getItem(key);
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error(`Dati corrotti per ${key}`);
  return parsed as T[];
}

export const loadMedicines = async () =>
  (await load<Medicine>(KEYS.medicines)).map((m) => ({ ...m, followUpIds: m.followUpIds ?? [] }));
export const saveMedicines = (list: Medicine[]) => AsyncStorage.setItem(KEYS.medicines, JSON.stringify(list));
export const loadAppointments = async () =>
  (await load<Appointment>(KEYS.appointments)).map(normalizeAppointment);
export const saveAppointments = (list: Appointment[]) =>
  AsyncStorage.setItem(KEYS.appointments, JSON.stringify(list));

/** Ultima occorrenza segnata come assunta, per farmaco (id → chiave occorrenza). */
export async function loadAcks(): Promise<Record<string, string>> {
  const raw = await AsyncStorage.getItem(KEYS.acks);
  return raw === null ? {} : (JSON.parse(raw) as Record<string, string>);
}
export const saveAcks = (acks: Record<string, string>) => AsyncStorage.setItem(KEYS.acks, JSON.stringify(acks));

export async function getFlag(name: string): Promise<boolean> {
  return (await AsyncStorage.getItem(`rp.flag.${name}`)) === '1';
}
export const setFlag = (name: string) => AsyncStorage.setItem(`rp.flag.${name}`, '1');

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
