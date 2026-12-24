import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { isRunningInExpoGo } from 'expo';
import { deleteLegacyChannels, dismissPresentedFor, getNotificationDiagnostics, refreshRecurringReminders, scheduleAppointment, requestExactAlarms, scheduleFollowUps, scheduleMedicine, setupNotifications, silenceFollowUps } from '../src/services/notifications';

jest.mock('expo', () => ({ isRunningInExpoGo: jest.fn() }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  scheduleNotificationAsync: jest.fn(async () => 'nid-1'),
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  AndroidImportance: { HIGH: 4 },
  AndroidAudioUsage: { ALARM: 4 },
  AndroidAudioContentType: { SONIFICATION: 4 },
  setNotificationChannelAsync: jest.fn(async () => undefined),
  deleteNotificationChannelAsync: jest.fn(async () => undefined),
  setNotificationCategoryAsync: jest.fn(async () => undefined),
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
  it('è un allarme come i farmaci: canale ALARM, alarmClock, insistente e a schermo intero', async () => {
    (isRunningInExpoGo as jest.Mock).mockReturnValue(false);
    await scheduleAppointment({ ...base, date: future });
    const arg = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0];
    expect(arg.trigger).toMatchObject({ channelId: 'alarm-classic', delivery: 'alarmClock' });
    expect(arg.content.data).toEqual({ insistent: true, fullScreen: true });
    expect(arg.content.sound).toBe('classic.wav');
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
  const med = { id: 'm', name: 'X', source: 'manual' as const, time: '08:00', ringtone: 'chime' as const, notificationIds: [], followUpIds: [] };
  beforeEach(() => {
    jest.clearAllMocks();
    jest.replaceProperty(Platform, 'OS', 'android');
  });
  afterEach(() => jest.restoreAllMocks());

  it('in Expo Go i canali Android non hanno la chiave sound (suono predefinito, niente NPE nativo)', async () => {
    (isRunningInExpoGo as jest.Mock).mockReturnValue(true);
    await setupNotifications();
    const calls = (Notifications.setNotificationChannelAsync as jest.Mock).mock.calls.filter(([id]) => id.startsWith('alarm-'));
    expect(calls).toHaveLength(4);
    for (const [, cfg] of calls) expect(Object.keys(cfg)).not.toContain('sound');
    await scheduleMedicine(med);
    expect((Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0].content.sound).toBe('default');
  });

  it('in una build vera ogni canale usa il file della suoneria', async () => {
    (isRunningInExpoGo as jest.Mock).mockReturnValue(false);
    await setupNotifications();
    const sounds = (Notifications.setNotificationChannelAsync as jest.Mock).mock.calls
      .filter(([id]) => id.startsWith('alarm-'))
      .map(([, cfg]) => cfg.sound)
      .sort();
    expect(sounds).toEqual(['chime.wav', 'classic.wav', 'pulse.wav', 'soft.wav']);
    await scheduleMedicine(med);
    expect((Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0].content.sound).toBe('chime.wav');
  });

  it('i canali dei farmaci usano lo stream ALARM così suonano anche in silenzioso/vibrazione', async () => {
    (isRunningInExpoGo as jest.Mock).mockReturnValue(false);
    await setupNotifications();
    const calls = (Notifications.setNotificationChannelAsync as jest.Mock).mock.calls.filter(([id]) => id.startsWith('alarm-'));
    expect(calls).toHaveLength(4);
    for (const [, cfg] of calls) expect(cfg.audioAttributes).toEqual({ usage: 4, contentType: 4 });
    await scheduleMedicine(med);
    expect((Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0].trigger.channelId).toBe('alarm-chime');
  });

  it('deleteLegacyChannels elimina i vecchi canali reminder-* e appointments', async () => {
    await deleteLegacyChannels();
    const ids = (Notifications.deleteNotificationChannelAsync as jest.Mock).mock.calls.map(([id]) => id).sort();
    expect(ids).toEqual(['appointments', 'reminder-chime', 'reminder-classic', 'reminder-pulse', 'reminder-soft']);
  });

  it('registra il pulsante "Assunta" e lo aggancia ad allarme e ripetizioni', async () => {
    (isRunningInExpoGo as jest.Mock).mockReturnValue(false);
    await setupNotifications();
    expect(Notifications.setNotificationCategoryAsync).toHaveBeenCalledWith('medicine', [
      { identifier: 'taken', buttonTitle: 'Assunta', options: { opensAppToForeground: true } },
    ]);
    await scheduleMedicine(med);
    await scheduleFollowUps(med, new Date(2027, 0, 10, 7, 0, 0));
    for (const [arg] of (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls) expect(arg.content.categoryIdentifier).toBe('medicine');
  });

  it('propaga l\'errore se la creazione di un canale fallisce', async () => {
    (isRunningInExpoGo as jest.Mock).mockReturnValue(false);
    (Notifications.setNotificationChannelAsync as jest.Mock).mockRejectedValueOnce(new Error('boom'));
    await expect(setupNotifications()).rejects.toThrow('boom');
  });
});

describe('diagnostica', () => {
  it('getNotificationDiagnostics riporta permesso e conteggio', async () => {
    (Notifications as unknown as Record<string, jest.Mock>).getAllScheduledNotificationsAsync = jest.fn(async () => [{}, {}]);
    expect(await getNotificationDiagnostics()).toEqual({ granted: true, pending: 2, exactAlarms: null });
  });
  it('su Android in una build vera riporta lo stato degli orari esatti', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    (isRunningInExpoGo as jest.Mock).mockReturnValue(false);
    const N = Notifications as unknown as Record<string, jest.Mock>;
    N.getAllScheduledNotificationsAsync = jest.fn(async () => []);
    N.getExactAlarmPermissionsAsync = jest.fn(async () => ({ granted: false }));
    N.requestExactAlarmPermissionsAsync = jest.fn(async () => ({ granted: true }));
    expect((await getNotificationDiagnostics()).exactAlarms).toBe(false);
    expect(await requestExactAlarms()).toBe(true);
    expect(N.requestExactAlarmPermissionsAsync).toHaveBeenCalled();
    jest.restoreAllMocks();
  });
  it('le notifiche dei farmaci usano alarmClock per non essere rimandate', async () => {
    jest.clearAllMocks();
    await scheduleMedicine({ id: 'm', name: 'X', source: 'manual', time: '08:00', ringtone: 'chime', notificationIds: [], followUpIds: [] });
    expect((Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0].trigger.delivery).toBe('alarmClock');
  });
});

describe('scheduleFollowUps', () => {
  const med = { id: 'm', name: 'Aspirina', source: 'manual' as const, time: '08:00', ringtone: 'soft' as const, notificationIds: [], followUpIds: [] };
  beforeEach(() => {
    jest.clearAllMocks();
    jest.replaceProperty(Platform, 'OS', 'android');
    (isRunningInExpoGo as jest.Mock).mockReturnValue(false);
  });
  afterEach(() => jest.restoreAllMocks());
  it('pianifica le ripetizioni come notifiche DATE sul canale della suoneria', async () => {
    const ids = await scheduleFollowUps(med, new Date(2027, 0, 10, 7, 0, 0));
    expect(ids).toHaveLength(30);
    const arg = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0];
    expect(arg.trigger).toMatchObject({ type: 'date', channelId: 'alarm-soft' });
    expect(arg.trigger.date).toEqual(new Date(2027, 0, 10, 8, 1, 0));
    expect(arg.content.sound).toBe('soft.wav');
    // Una suoneria breve a notifica, non in loop né a schermo intero: il loop vale solo per la notifica principale.
    expect(arg.content.data).toEqual({ medicineId: 'm', followUp: true });
  });
  it('se il farmaco è già segnato assunta non pianifica le ripetizioni dell\'occorrenza già assunta', async () => {
    const ids = await scheduleFollowUps(med, new Date(2027, 0, 10, 7, 0, 0), '2027-01-10T08:00');
    expect(ids).toHaveLength(30);
    expect((Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0].trigger.date).toEqual(new Date(2027, 0, 11, 8, 1, 0));
  });
  it('se una pianificazione fallisce annulla quelle già fatte e propaga l\'errore', async () => {
    const N = Notifications as unknown as Record<string, jest.Mock>;
    N.cancelScheduledNotificationAsync = jest.fn(async () => undefined);
    (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValueOnce('a').mockResolvedValueOnce('b').mockRejectedValueOnce(new Error('boom'));
    await expect(scheduleFollowUps(med, new Date(2027, 0, 10, 7, 0, 0))).rejects.toThrow('boom');
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith('a');
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith('b');
  });
});

describe('dismissPresentedFor', () => {
  it('rimuove solo le notifiche consegnate del farmaco indicato', async () => {
    const N = Notifications as unknown as Record<string, jest.Mock>;
    N.getPresentedNotificationsAsync = jest.fn(async () => [
      { request: { identifier: 'a', content: { data: { medicineId: 'm1' } } } },
      { request: { identifier: 'b', content: { data: { medicineId: 'altro' } } } },
      { request: { identifier: 'c', content: { data: null } } },
    ]);
    N.dismissNotificationAsync = jest.fn(async () => undefined);
    await dismissPresentedFor('m1');
    expect(N.dismissNotificationAsync).toHaveBeenCalledTimes(1);
    expect(N.dismissNotificationAsync).toHaveBeenCalledWith('a');
  });
});

describe('silenceFollowUps', () => {
  it('annulla solo le ripetizioni in coda del farmaco indicato, anche se gli id non sono salvati', async () => {
    const N = Notifications as unknown as Record<string, jest.Mock>;
    N.getAllScheduledNotificationsAsync = jest.fn(async () => [
      { identifier: 'a', content: { data: { medicineId: 'm1', followUp: true } } },
      { identifier: 'b', content: { data: { medicineId: 'm1' } } }, // la giornaliera principale: resta
      { identifier: 'c', content: { data: { medicineId: 'altro', followUp: true } } },
      { identifier: 'd', content: { data: null } },
    ]);
    N.cancelScheduledNotificationAsync = jest.fn(async () => undefined);
    await silenceFollowUps('m1');
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith('a');
  });
});
