import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { isRunningInExpoGo } from 'expo';
import { getNotificationDiagnostics, refreshRecurringReminders, scheduleAppointment, scheduleMedicine, sendTestNotification, setupNotifications } from '../src/services/notifications';

jest.mock('expo', () => ({ isRunningInExpoGo: jest.fn() }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  scheduleNotificationAsync: jest.fn(async () => 'nid-1'),
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  AndroidImportance: { HIGH: 4 },
  setNotificationChannelAsync: jest.fn(async () => undefined),
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
}));

const base = { doctorType: 'Cardiologo', labelName: 'Controllo', time: '10:00', reminderMinutes: 60, repeat: 'none' as const };
const future = `${new Date().getFullYear() + 1}-06-15`;

describe('scheduleAppointment', () => {
  beforeEach(() => jest.clearAllMocks());
  it('non pianifica se il promemoria è disattivato', async () => {
    expect(await scheduleAppointment({ ...base, date: future, reminderMinutes: 0 })).toEqual([]);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
  it('non pianifica se l\'istante è nel passato', async () => {
    expect(await scheduleAppointment({ ...base, date: '2020-01-01' })).toEqual([]);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
  it('pianifica una notifica DATE all\'orario corretto', async () => {
    expect(await scheduleAppointment({ ...base, date: future })).toEqual(['nid-1']);
    const arg = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0];
    expect(arg.trigger.type).toBe('date');
    expect(arg.trigger.date.getHours()).toBe(9);
    expect(arg.content.title).toContain('Cardiologo');
  });
});

describe('refreshRecurringReminders', () => {
  beforeEach(() => jest.clearAllMocks());
  it('ripianifica solo le serie e annulla le vecchie notifiche', async () => {
    (Notifications as unknown as { cancelScheduledNotificationAsync: jest.Mock }).cancelScheduledNotificationAsync = jest.fn(async () => undefined);
    const mkA = (id: string, repeat: 'none' | 'daily') => ({
      id, doctorType: 'X', date: '2020-01-01', time: '10:00', labelName: '', labelColor: '#000000', reminderMinutes: 60, repeat, notificationIds: [`old-${id}`],
    });
    const out = await refreshRecurringReminders([mkA('1', 'none'), mkA('2', 'daily')]);
    expect(out[0].notificationIds).toEqual(['old-1']);
    expect(out[1].notificationIds).toHaveLength(14);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(14);
    expect((Notifications as unknown as { cancelScheduledNotificationAsync: jest.Mock }).cancelScheduledNotificationAsync).toHaveBeenCalledWith('old-2');
  });
});

describe('suonerie personalizzate', () => {
  const med = { id: 'm', name: 'X', source: 'manual' as const, time: '08:00', ringtone: 'chime' as const, notificationIds: [] };
  beforeEach(() => {
    jest.clearAllMocks();
    jest.replaceProperty(Platform, 'OS', 'android');
  });
  afterEach(() => jest.restoreAllMocks());

  it('in Expo Go i canali Android non hanno la chiave sound (suono predefinito, niente NPE nativo)', async () => {
    (isRunningInExpoGo as jest.Mock).mockReturnValue(true);
    await setupNotifications();
    const calls = (Notifications.setNotificationChannelAsync as jest.Mock).mock.calls.filter(([id]) => id.startsWith('reminder-'));
    expect(calls).toHaveLength(4);
    for (const [, cfg] of calls) expect(Object.keys(cfg)).not.toContain('sound');
    await scheduleMedicine(med);
    expect((Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0].content.sound).toBe('default');
  });

  it('in una build vera ogni canale usa il file della suoneria', async () => {
    (isRunningInExpoGo as jest.Mock).mockReturnValue(false);
    await setupNotifications();
    const sounds = (Notifications.setNotificationChannelAsync as jest.Mock).mock.calls
      .filter(([id]) => id.startsWith('reminder-'))
      .map(([, cfg]) => cfg.sound)
      .sort();
    expect(sounds).toEqual(['chime.wav', 'classic.wav', 'pulse.wav', 'soft.wav']);
    await scheduleMedicine(med);
    expect((Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0].content.sound).toBe('chime.wav');
  });

  it('propaga l\'errore se la creazione di un canale fallisce', async () => {
    (isRunningInExpoGo as jest.Mock).mockReturnValue(false);
    (Notifications.setNotificationChannelAsync as jest.Mock).mockRejectedValueOnce(new Error('boom'));
    await expect(setupNotifications()).rejects.toThrow('boom');
  });
});

describe('diagnostica', () => {
  it('sendTestNotification pianifica una notifica TIME_INTERVAL', async () => {
    const N = Notifications as unknown as { SchedulableTriggerInputTypes: Record<string, string> };
    N.SchedulableTriggerInputTypes.TIME_INTERVAL = 'timeInterval';
    jest.clearAllMocks();
    await sendTestNotification(5);
    const arg = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0];
    expect(arg.trigger).toMatchObject({ type: 'timeInterval', seconds: 5 });
  });
  it('getNotificationDiagnostics riporta permesso e conteggio', async () => {
    (Notifications as unknown as Record<string, jest.Mock>).getAllScheduledNotificationsAsync = jest.fn(async () => [{}, {}]);
    expect(await getNotificationDiagnostics()).toEqual({ granted: true, pending: 2 });
  });
});
