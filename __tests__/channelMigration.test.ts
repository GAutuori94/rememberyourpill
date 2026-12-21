import { Platform } from 'react-native';
import { migrateToAlarmChannels } from '../src/services/channelMigration';
import * as storage from '../src/services/storage';
import * as notif from '../src/services/notifications';
import type { Medicine } from '../src/domain/types';

jest.mock('../src/services/storage', () => ({
  getFlag: jest.fn(),
  setFlag: jest.fn(async () => undefined),
  loadMedicines: jest.fn(),
  saveMedicines: jest.fn(async () => undefined),
}));
jest.mock('../src/services/notifications', () => ({
  notificationsSupported: true,
  setupNotifications: jest.fn(async () => undefined),
  scheduleMedicine: jest.fn(),
  cancelNotifications: jest.fn(async () => undefined),
  deleteLegacyChannels: jest.fn(async () => undefined),
}));

const med = (id: string): Medicine => ({
  id, name: id, source: 'manual', dosage: '', time: '08:00', ringtone: 'classic', notificationIds: [`old-${id}`], followUpIds: [],
});

describe('migrateToAlarmChannels', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.replaceProperty(Platform, 'OS', 'android');
    (storage.getFlag as jest.Mock).mockResolvedValue(false);
    (storage.loadMedicines as jest.Mock).mockResolvedValue([med('a'), med('b')]);
    (notif.scheduleMedicine as jest.Mock).mockImplementation(async (m: Medicine) => [`new-${m.id}`]);
  });
  afterEach(() => jest.restoreAllMocks());

  it('ripianifica sui nuovi canali, salva, poi cancella le vecchie notifiche e i vecchi canali', async () => {
    await migrateToAlarmChannels();
    expect((storage.saveMedicines as jest.Mock).mock.calls[0][0].map((m: Medicine) => m.notificationIds)).toEqual([['new-a'], ['new-b']]);
    expect(notif.cancelNotifications).toHaveBeenCalledWith(['old-a', 'old-b']);
    expect(notif.deleteLegacyChannels).toHaveBeenCalled();
    expect(storage.setFlag).toHaveBeenCalledWith('alarmChannelsV2');
  });

  it('è una tantum: con il flag già impostato non fa nulla', async () => {
    (storage.getFlag as jest.Mock).mockResolvedValue(true);
    await migrateToAlarmChannels();
    expect(notif.scheduleMedicine).not.toHaveBeenCalled();
    expect(storage.setFlag).not.toHaveBeenCalled();
  });

  it('non fa nulla fuori da Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await migrateToAlarmChannels();
    expect(storage.getFlag).not.toHaveBeenCalled();
  });

  it('se una pianificazione fallisce annulla le nuove, non tocca le vecchie, non salva e non imposta il flag', async () => {
    (notif.scheduleMedicine as jest.Mock).mockResolvedValueOnce(['new-a']).mockRejectedValueOnce(new Error('boom'));
    await expect(migrateToAlarmChannels()).rejects.toThrow('boom');
    expect(notif.cancelNotifications).toHaveBeenCalledWith(['new-a']);
    expect(notif.cancelNotifications).not.toHaveBeenCalledWith(['old-a', 'old-b']);
    expect(storage.saveMedicines).not.toHaveBeenCalled();
    expect(notif.deleteLegacyChannels).not.toHaveBeenCalled();
    expect(storage.setFlag).not.toHaveBeenCalled();
  });
});
