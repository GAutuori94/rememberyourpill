import { armFollowUps, findActiveAlarms, loadTaken, rearmAllFollowUps, setTaken } from '../src/services/alarm';
import * as storage from '../src/services/storage';
import * as notif from '../src/services/notifications';
import type { Medicine } from '../src/domain/types';

jest.mock('../src/services/storage', () => ({
  loadMedicines: jest.fn(),
  saveMedicines: jest.fn(async () => undefined),
  loadAcks: jest.fn(),
  saveAcks: jest.fn(async () => undefined),
  loadHistory: jest.fn(async () => []),
  saveHistory: jest.fn(async () => undefined),
}));
jest.mock('../src/services/notifications', () => ({
  cancelNotifications: jest.fn(async () => undefined),
  scheduleMedicine: jest.fn(async () => ['m-new']),
  scheduleFollowUps: jest.fn(async () => ['f-new']),
  silenceFollowUps: jest.fn(async () => undefined),
  dismissPresentedFor: jest.fn(async () => undefined),
}));

const med: Medicine = { id: 'm1', name: 'Tachipirina', source: 'manual', time: '08:00', ringtone: 'classic', notificationIds: ['n'], followUpIds: ['f-old'] };
const now = new Date(2027, 0, 10, 8, 3, 0);

beforeEach(() => {
  jest.clearAllMocks();
  (storage.loadMedicines as jest.Mock).mockResolvedValue([med]);
  (storage.loadAcks as jest.Mock).mockResolvedValue({});
});

describe('alarm service', () => {
  it('findActiveAlarms elenca i farmaci in allarme e non quelli già assunti', async () => {
    expect(await findActiveAlarms(now)).toHaveLength(1);
    (storage.loadAcks as jest.Mock).mockResolvedValue({ m1: '2027-01-10T08:00' });
    expect(await findActiveAlarms(now)).toHaveLength(0);
  });
  it('armFollowUps passa a scheduleFollowUps la chiave dell\'occorrenza già assunta', async () => {
    (storage.loadAcks as jest.Mock).mockResolvedValue({ m1: '2027-01-10T08:00' });
    await armFollowUps(med, now);
    expect(notif.scheduleFollowUps).toHaveBeenCalledWith(med, now, '2027-01-10T08:00');
  });
  it('loadTaken riporta lo stato dell\'occorrenza corrente per ogni farmaco', async () => {
    expect(await loadTaken([med], now)).toEqual({ m1: false });
    (storage.loadAcks as jest.Mock).mockResolvedValue({ m1: '2027-01-10T08:00' });
    expect(await loadTaken([med], now)).toEqual({ m1: true });
    expect(await loadTaken([med], new Date(2027, 0, 11, 9, 0, 0))).toEqual({ m1: false }); // il giorno dopo si riparte
  });
  it('setTaken(true) registra l\'assunzione, toglie la notifica, annulla le ripetizioni e arma quelle di domani', async () => {
    await setTaken(med, true, now);
    expect(storage.saveAcks).toHaveBeenCalledWith({ m1: '2027-01-10T08:00' });
    expect(notif.dismissPresentedFor).toHaveBeenCalledWith('m1');
    expect(notif.silenceFollowUps).toHaveBeenCalledWith('m1');
    expect(notif.cancelNotifications).toHaveBeenCalledWith(['f-old']);
    expect((storage.saveMedicines as jest.Mock).mock.calls[0][0][0].followUpIds).toEqual(['f-new']);
  });
  it('setTaken(false) toglie il flag e riarma le ripetizioni', async () => {
    (storage.loadAcks as jest.Mock).mockResolvedValue({ m1: '2027-01-10T08:00' });
    await setTaken(med, false, now);
    expect(storage.saveAcks).toHaveBeenCalledWith({});
    expect(notif.dismissPresentedFor).not.toHaveBeenCalled();
    expect(notif.scheduleFollowUps).toHaveBeenCalled();
  });
  it('se la nuova pianificazione fallisce, le ripetizioni di oggi sono comunque annullate e nulla viene salvato', async () => {
    (notif.scheduleFollowUps as jest.Mock).mockRejectedValueOnce(new Error('boom'));
    await expect(setTaken(med, true, now)).rejects.toThrow('boom');
    expect(notif.silenceFollowUps).toHaveBeenCalled();
    expect(storage.saveMedicines).not.toHaveBeenCalled();
  });
  it('rearmAllFollowUps riprogramma tutti i farmaci', async () => {
    await rearmAllFollowUps(now);
    expect(notif.scheduleFollowUps).toHaveBeenCalledTimes(1);
    expect(notif.dismissPresentedFor).not.toHaveBeenCalled(); // all'avvio non si svuota la tendina
    expect((storage.saveMedicines as jest.Mock).mock.calls[0][0][0].followUpIds).toEqual(['f-new']);
  });
});
