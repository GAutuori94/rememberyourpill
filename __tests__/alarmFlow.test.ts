import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { armFollowUps, rearmAllFollowUps, setTaken } from '../src/services/alarm';
import { FOLLOW_UP_COUNT } from '../src/domain/alarm';
import { handleNotificationResponse } from '../src/services/notificationActions';
import { loadHistory, loadMedicines, saveMedicines } from '../src/services/storage';
import { scheduleMedicine } from '../src/services/notifications';
import type { Medicine } from '../src/domain/types';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo', () => ({ isRunningInExpoGo: () => false }));

type Req = { content: { data?: Record<string, unknown> }; trigger: { type: string; date?: Date; weekday?: number } };
// Simula l'archivio delle notifiche del sistema: pianificate e già consegnate (nel pannello).
const mockPending = new Map<string, Req>();
const mockPresented = new Map<string, Req>();
let mockSeq = 0;
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily', WEEKLY: 'weekly' },
  scheduleNotificationAsync: jest.fn(async (req: Req) => {
    const id = `n${++mockSeq}`;
    mockPending.set(id, req);
    return id;
  }),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => void mockPending.delete(id)),
  getAllScheduledNotificationsAsync: jest.fn(async () => [...mockPending].map(([identifier, r]) => ({ identifier, content: r.content }))),
  getPresentedNotificationsAsync: jest.fn(async () => [...mockPresented].map(([identifier, r]) => ({ request: { identifier, content: r.content } }))),
  dismissNotificationAsync: jest.fn(async (id: string) => void mockPresented.delete(id)),
  clearLastNotificationResponse: jest.fn(),
}));

const dates = (day?: number) =>
  [...mockPending.values()]
    .filter((r) => r.trigger.type === 'date')
    .map((r) => r.trigger.date as Date)
    .filter((d) => day === undefined || d.getDate() === day)
    .sort((a, b) => a.getTime() - b.getTime());

beforeEach(async () => {
  mockPending.clear();
  mockPresented.clear();
  mockSeq = 0;
  await AsyncStorage.clear();
  jest.replaceProperty(Platform, 'OS', 'android');
});
afterEach(() => jest.restoreAllMocks());

async function createMedicine(now: Date): Promise<Medicine> {
  const med: Medicine = { id: 'm1', name: 'Tachipirina', source: 'manual', time: '08:00', ringtone: 'chime', notificationIds: [], followUpIds: [] };
  med.notificationIds = await scheduleMedicine(med);
  med.followUpIds = await armFollowUps(med, now);
  await saveMedicines([med]);
  return med;
}

describe('flusso completo: allarme → assunta', () => {
  const N = FOLLOW_UP_COUNT;

  it('prima di assunta le ripetizioni restano in coda; dopo assunta restano solo la giornaliera e quelle di domani', async () => {
    await createMedicine(new Date(2027, 0, 10, 7, 0, 0));
    expect(dates(10)).toHaveLength(N);

    // L'app viene aperta alle 08:03:30 toccando la notifica: rinnovo all'avvio, ma il farmaco non è ancora segnato assunta.
    await rearmAllFollowUps(new Date(2027, 0, 10, 8, 3, 30));
    expect(dates(10).length).toBeGreaterThan(0);
    expect(dates(10)[0]).toEqual(new Date(2027, 0, 10, 8, 4, 0));

    await setTaken((await loadMedicines())[0], true, new Date(2027, 0, 10, 8, 3, 40));
    expect(dates(10)).toEqual([]);
    expect(dates(11)).toHaveLength(N);
    expect([...mockPending.values()].filter((r) => r.trigger.type === 'daily')).toHaveLength(1);
  });

  it('se la notifica viene toccata o scartata ma il farmaco non è assunta, le ripetizioni continuano', async () => {
    await createMedicine(new Date(2027, 0, 10, 7, 0, 0));
    mockPresented.set('p1', { content: { data: { medicineId: 'm1' } }, trigger: { type: 'date' } });
    mockPresented.delete('p1'); // l'utente la tocca / la scarta: l'app non ne è informata
    await rearmAllFollowUps(new Date(2027, 0, 10, 8, 2, 0));
    expect(dates(10)[0]).toEqual(new Date(2027, 0, 10, 8, 3, 0));
    expect(dates(10)).toHaveLength(N - 2);
  });

  it('togliere il flag assunta fa riprendere le ripetizioni residue', async () => {
    await createMedicine(new Date(2027, 0, 10, 7, 0, 0));
    const now = new Date(2027, 0, 10, 8, 2, 0);
    await setTaken((await loadMedicines())[0], true, now);
    expect(dates(10)).toEqual([]);
    await setTaken((await loadMedicines())[0], false, now);
    expect(dates(10)).toHaveLength(N - 2);
  });

  it('segnare assunta in anticipo salta le ripetizioni di oggi e tiene quelle di domani', async () => {
    await createMedicine(new Date(2027, 0, 10, 6, 0, 0));
    await setTaken((await loadMedicines())[0], true, new Date(2027, 0, 10, 7, 30, 0));
    expect(dates(10)).toEqual([]);
    expect(dates(11)).toHaveLength(N);
  });

  // Simula il sistema: l'allarme principale (schermo intero) scatta in quel giorno e ora?
  const rings = (day: Date) =>
    [...mockPending.values()].filter(
      (r) =>
        r.content.data?.fullScreen === true &&
        (r.trigger.type === 'daily' ||
          (r.trigger.type === 'weekly' && r.trigger.weekday === day.getDay() + 1) ||
          r.trigger.date?.getTime() === day.getTime()),
    ).length;
  const at8 = (d: number) => new Date(2027, 0, d, 8, 0, 0);

  it('assunta prima dell\'orario: l\'allarme di oggi non suona, quelli dei giorni successivi sì (una volta sola)', async () => {
    await createMedicine(new Date(2027, 0, 10, 6, 0, 0));
    await setTaken((await loadMedicines())[0], true, new Date(2027, 0, 10, 7, 30, 0));
    expect([...mockPending.values()].filter((r) => r.trigger.type === 'daily')).toHaveLength(0);
    expect(rings(at8(10))).toBe(0);
    for (let d = 11; d <= 10 + 7 * 8; d++) expect(rings(at8(d))).toBe(1);
    expect((await loadMedicines())[0].notificationIds).toHaveLength(14);
  });

  it('riaprendo l\'app prima dell\'orario l\'allarme di oggi resta saltato, dopo l\'orario torna la giornaliera', async () => {
    await createMedicine(new Date(2027, 0, 10, 6, 0, 0));
    await setTaken((await loadMedicines())[0], true, new Date(2027, 0, 10, 7, 30, 0));
    await rearmAllFollowUps(new Date(2027, 0, 10, 7, 45, 0));
    expect(rings(at8(10))).toBe(0);
    await rearmAllFollowUps(new Date(2027, 0, 10, 9, 0, 0));
    expect([...mockPending.values()].filter((r) => r.content.data?.fullScreen === true).map((r) => r.trigger.type)).toEqual(['daily']);
  });

  it('togliendo il flag prima dell\'orario l\'allarme di oggi torna a suonare', async () => {
    await createMedicine(new Date(2027, 0, 10, 6, 0, 0));
    await setTaken((await loadMedicines())[0], true, new Date(2027, 0, 10, 7, 30, 0));
    await setTaken((await loadMedicines())[0], false, new Date(2027, 0, 10, 7, 40, 0));
    expect(rings(at8(10))).toBe(1);
    expect((await loadMedicines())[0].notificationIds).toHaveLength(1);
  });

  it('assunta silenzia anche le ripetizioni orfane i cui id non sono stati salvati', async () => {
    const med = await createMedicine(new Date(2027, 0, 10, 7, 0, 0));
    await saveMedicines([{ ...med, followUpIds: [] }]); // id persi (es. salvataggio concorrente)
    expect(dates(10)).toHaveLength(N);
    await setTaken((await loadMedicines())[0], true, new Date(2027, 0, 10, 8, 3, 0));
    expect(dates(10)).toEqual([]);
  });

  it('assunta toglie dalla tendina le notifiche già consegnate di quel farmaco, non quelle di altri', async () => {
    await createMedicine(new Date(2027, 0, 10, 7, 0, 0));
    mockPresented.set('p1', { content: { data: { medicineId: 'm1' } }, trigger: { type: 'date' } });
    mockPresented.set('p2', { content: { data: { medicineId: 'altro' } }, trigger: { type: 'date' } });
    await setTaken((await loadMedicines())[0], true, new Date(2027, 0, 10, 8, 2, 0));
    expect([...mockPresented.keys()]).toEqual(['p2']);
  });

  it('il rinnovo all\'avvio non toglie dalla tendina le notifiche consegnate', async () => {
    await createMedicine(new Date(2027, 0, 10, 7, 0, 0));
    mockPresented.set('p1', { content: { data: { medicineId: 'm1' } }, trigger: { type: 'date' } });
    await rearmAllFollowUps(new Date(2027, 0, 10, 8, 2, 0));
    expect([...mockPresented.keys()]).toEqual(['p1']);
  });

  it('avvio e assunta concorrenti non lasciano duplicati né ripetizioni di oggi', async () => {
    await createMedicine(new Date(2027, 0, 10, 7, 0, 0));
    const now = new Date(2027, 0, 10, 8, 2, 0);
    await Promise.all([rearmAllFollowUps(now), setTaken((await loadMedicines())[0], true, now)]);
    const all = dates();
    expect(new Set(all.map((d) => d.getTime())).size).toBe(all.length);
    expect(dates(10)).toEqual([]);
  });
});

describe('scorta, storico e pulsante "Assunta" della notifica', () => {
  const morning = new Date(2027, 0, 10, 8, 2, 0);
  const setup = async (stock?: number) => {
    const med = await createMedicine(new Date(2027, 0, 10, 7, 0, 0));
    await saveMedicines([{ ...med, stock, perDose: 2 }]);
  };
  const stored = async () => (await loadMedicines())[0];
  const lowStockNotices = () => [...mockPending.values()].filter((r) => !r.content.data);
  const response = (actionIdentifier: string, date: Date, medicineId = 'm1') =>
    ({ actionIdentifier, notification: { date: date.getTime(), request: { content: { data: { medicineId } } } } }) as never;

  it('assunta scala la scorta una sola volta e scrive lo storico; togliendo la spunta si ripristina', async () => {
    await setup(30);
    await setTaken(await stored(), true, morning);
    await setTaken(await stored(), true, morning);
    expect((await stored()).stock).toBe(28);
    expect(await loadHistory()).toMatchObject([{ medicineId: 'm1', day: '2027-01-10', time: '08:00', units: 2 }]);
    await setTaken(await stored(), false, morning);
    expect((await stored()).stock).toBe(30);
    expect(await loadHistory()).toEqual([]);
  });

  it('con scorta quasi finita non va sotto zero e restituisce solo quanto scalato', async () => {
    await setup(1);
    await setTaken(await stored(), true, morning);
    expect((await stored()).stock).toBe(0);
    await setTaken(await stored(), false, morning);
    expect((await stored()).stock).toBe(1);
  });

  it('avvisa quando la scorta scende sotto la soglia', async () => {
    await setup(16);
    await setTaken(await stored(), true, morning);
    expect(lowStockNotices()).toHaveLength(1);
    expect(lowStockNotices()[0].content).toMatchObject({ title: 'Tachipirina', body: expect.stringContaining('14 rimaste') });
  });

  it('il pulsante della notifica segna la dose del giorno della notifica', async () => {
    await setup(30);
    await handleNotificationResponse(response('taken', new Date(2027, 0, 10, 8, 0, 0)));
    expect((await loadHistory()).map((e) => e.day)).toEqual(['2027-01-10']);
    expect((await stored()).stock).toBe(28);
  });

  it('il semplice tocco sulla notifica o un farmaco eliminato non segnano nulla', async () => {
    await setup(30);
    await handleNotificationResponse(response('expo.modules.notifications.actions.DEFAULT', morning));
    await handleNotificationResponse(response('taken', morning, 'sparito'));
    await handleNotificationResponse(null);
    expect(await loadHistory()).toEqual([]);
    expect((await stored()).stock).toBe(30);
  });
});
