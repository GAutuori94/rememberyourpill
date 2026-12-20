import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { Appointment, Medicine } from '../domain/types';
import { upcomingReminders } from '../domain/recurrence';
import { RINGTONES, channelIdFor, soundFileFor } from '../domain/ringtones';
import { parseTime } from '../domain/validation';
import { customSoundsSupported } from './runtime';

export const notificationsSupported = Platform.OS !== 'web';

if (notificationsSupported) Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const APPOINTMENT_CHANNEL = 'appointments';

export async function setupNotifications(): Promise<void> {
  if (!notificationsSupported) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(APPOINTMENT_CHANNEL, {
      name: 'Appuntamenti medici',
      importance: Notifications.AndroidImportance.HIGH,
    });
    for (const r of RINGTONES) {
      await Notifications.setNotificationChannelAsync(channelIdFor(r.id), {
        name: `Promemoria – ${r.label}`,
        importance: Notifications.AndroidImportance.HIGH,
        // Senza la chiave `sound` Android usa il suono predefinito; 'default' come nome file farebbe fallire il modulo nativo (NPE).
        ...(customSoundsSupported() ? { sound: r.file } : {}),
      });
    }
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return;
  const req = await Notifications.requestPermissionsAsync();
  if (!req.granted) throw new Error('Permesso notifiche negato: i promemoria non suoneranno.');
}

/** Pianifica una notifica giornaliera ricorrente e restituisce gli id per poterla annullare. */
export async function scheduleMedicine(m: Medicine): Promise<string[]> {
  if (!notificationsSupported) return [];
  const { hour, minute } = parseTime(m.time);
  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: 'È ora della medicina',
      body: m.dosage ? `${m.name} – ${m.dosage}` : m.name,
      sound: customSoundsSupported() ? soundFileFor(m.ringtone) : 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: channelIdFor(m.ringtone),
    },
  });
  return [id];
}

export async function cancelNotifications(ids: string[]): Promise<void> {
  if (!notificationsSupported) return;
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
}

/** Pianifica i prossimi promemoria (uno solo se non ripetuto, una finestra di occorrenze se ripetuto). */
export async function scheduleAppointment(
  a: Pick<Appointment, 'doctorType' | 'date' | 'time' | 'reminderMinutes' | 'labelName' | 'repeat'>,
): Promise<string[]> {
  if (!notificationsSupported) return [];
  const dates = upcomingReminders(a, new Date());
  const ids: string[] = [];
  try {
    for (const date of dates) {
      ids.push(
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `Appuntamento: ${a.doctorType}`,
            body: `Alle ${a.time}${a.labelName ? ` – ${a.labelName}` : ''}`,
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: APPOINTMENT_CHANNEL },
        }),
      );
    }
  } catch (e) {
    await cancelNotifications(ids); // niente promemoria parziali orfani
    throw e;
  }
  return ids;
}

/** Rinnova la finestra dei promemoria delle serie ripetute; da chiamare all'avvio dell'app. */
export async function refreshRecurringReminders(list: Appointment[]): Promise<Appointment[]> {
  if (!notificationsSupported) return list;
  const next: Appointment[] = [];
  for (const a of list) {
    if (a.repeat === 'none') {
      next.push(a);
      continue;
    }
    const ids = await scheduleAppointment(a);
    await cancelNotifications(a.notificationIds);
    next.push({ ...a, notificationIds: ids });
  }
  return next;
}

export type NotificationDiagnostics = { granted: boolean; pending: number };

/** Stato reale lato sistema: serve a distinguere "non pianificata" da "pianificata ma non consegnata". */
export async function getNotificationDiagnostics(): Promise<NotificationDiagnostics> {
  if (!notificationsSupported) return { granted: false, pending: 0 };
  const [perm, pending] = await Promise.all([
    Notifications.getPermissionsAsync(),
    Notifications.getAllScheduledNotificationsAsync(),
  ]);
  return { granted: perm.granted, pending: pending.length };
}

/** Notifica immediata (tra `seconds`) per verificare che il telefono le consegni. */
export async function sendTestNotification(seconds = 10): Promise<void> {
  if (!notificationsSupported) throw new Error('Le notifiche non sono disponibili sul web.');
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Notifica di prova', body: 'Le notifiche funzionano.', sound: 'default' },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      channelId: APPOINTMENT_CHANNEL,
    },
  });
}
