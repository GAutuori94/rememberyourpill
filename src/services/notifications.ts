import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { Appointment, Medicine } from '../domain/types';
import { upcomingReminders } from '../domain/recurrence';
import { pendingFollowUps } from '../domain/alarm';
import { stockMessage } from '../domain/stock';
import { DEFAULT_RINGTONE, RINGTONES, channelIdFor, legacyChannelIdFor, soundFileFor } from '../domain/ringtones';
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

/** Canale pre-ALARM degli appuntamenti: sostituito dal canale `alarm-classic` (vedi deleteLegacyChannels). */
const LEGACY_APPOINTMENT_CHANNEL = 'appointments';
const APPOINTMENT_CHANNEL = channelIdFor(DEFAULT_RINGTONE);

const MEDICINE_CATEGORY = 'medicine';
export const TAKEN_ACTION = 'taken';
const STOCK_CHANNEL = 'stock';

export async function setupNotifications(): Promise<void> {
  if (!notificationsSupported) return;
  if (Platform.OS === 'android') {
    for (const r of RINGTONES) {
      await Notifications.setNotificationChannelAsync(channelIdFor(r.id), {
        name: `Promemoria – ${r.label}`,
        importance: Notifications.AndroidImportance.HIGH,
        // Stream ALARM come la sveglia di sistema: suona anche con telefono in silenzioso/vibrazione e in "Non disturbare" (le sveglie sono ammesse).
        audioAttributes: {
          usage: Notifications.AndroidAudioUsage.ALARM,
          contentType: Notifications.AndroidAudioContentType.SONIFICATION,
        },
        // Senza la chiave `sound` Android usa il suono predefinito; 'default' come nome file farebbe fallire il modulo nativo (NPE).
        ...(customSoundsSupported() ? { sound: r.file } : {}),
      });
    }
  }
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(STOCK_CHANNEL, {
      name: 'Scorte in esaurimento',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  await Notifications.setNotificationCategoryAsync(MEDICINE_CATEGORY, [
    // Il tocco apre l'app, che segna la dose (vedi notificationActions): così funziona anche ad app chiusa.
    { identifier: TAKEN_ACTION, buttonTitle: 'Assunta', options: { opensAppToForeground: true } },
  ]);
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return;
  const req = await Notifications.requestPermissionsAsync();
  if (!req.granted) throw new Error('Permesso notifiche negato: i promemoria non suoneranno.');
}

/** Elimina i canali `reminder-*` e `appointments` (audio come notifica, muti in silenzioso) sostituiti dai canali `alarm-*`. */
export async function deleteLegacyChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  for (const r of RINGTONES) await Notifications.deleteNotificationChannelAsync(legacyChannelIdFor(r.id));
  await Notifications.deleteNotificationChannelAsync(LEGACY_APPOINTMENT_CHANNEL);
}

/** Settimane coperte con notifiche singole nel giorno della settimana saltato, se l'app non viene più riaperta. */
export const SKIP_COVER_WEEKS = 8;

/**
 * Pianifica l'allarme del farmaco e restituisce gli id per poterlo annullare.
 * Normalmente è una notifica giornaliera. Una giornaliera non può saltare un solo giorno: con `skip`
 * (occorrenza di oggi già assunta) si usano 6 settimanali per gli altri giorni più notifiche singole per lo
 * stesso giorno delle settimane successive; la giornaliera viene ripristinata al primo avvio utile.
 */
export async function scheduleMedicine(m: Medicine, skip: Date | null = null): Promise<string[]> {
  if (!notificationsSupported) return [];
  const { hour, minute } = parseTime(m.time);
  const content = {
    title: 'È ora della medicina',
    body: m.dosage ? `${m.name} – ${m.dosage}` : m.name,
    sound: customSoundsSupported() ? soundFileFor(m.ringtone) : 'default',
    data: { medicineId: m.id, insistent: true, fullScreen: true },
    categoryIdentifier: MEDICINE_CATEGORY,
  };
  // setAlarmClock: Android non lo rimanda per il risparmio energetico (con permesso orari esatti). Mostra l'icona sveglia finché non scatta.
  const base = { channelId: channelIdFor(m.ringtone), delivery: 'alarmClock' as const };
  const { DAILY, WEEKLY, DATE } = Notifications.SchedulableTriggerInputTypes;
  const triggers: Notifications.SchedulableNotificationTriggerInput[] = [];
  if (!skip) {
    triggers.push({ ...base, type: DAILY, hour, minute });
  } else {
    const skippedWeekday = skip.getDay() + 1; // expo: 1 = domenica
    for (let weekday = 1; weekday <= 7; weekday++) {
      if (weekday !== skippedWeekday) triggers.push({ ...base, type: WEEKLY, weekday, hour, minute });
    }
    for (let week = 1; week <= SKIP_COVER_WEEKS; week++) {
      const date = new Date(skip.getFullYear(), skip.getMonth(), skip.getDate() + 7 * week, hour, minute);
      triggers.push({ ...base, type: DATE, date });
    }
  }
  const ids: string[] = [];
  try {
    for (const trigger of triggers) ids.push(await Notifications.scheduleNotificationAsync({ content, trigger }));
  } catch (e) {
    await cancelNotifications(ids); // niente allarmi parziali orfani
    throw e;
  }
  return ids;
}

/** Avviso immediato, non un allarme: canale normale, rispetta il silenzioso. */
export async function notifyLowStock(m: Medicine): Promise<void> {
  if (!notificationsSupported || m.stock === undefined) return;
  await Notifications.scheduleNotificationAsync({
    content: { title: m.name, body: stockMessage(m.stock, m.perDose) },
    trigger: { channelId: STOCK_CHANNEL },
  });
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
            sound: customSoundsSupported() ? soundFileFor(DEFAULT_RINGTONE) : 'default',
            // Come i farmaci: suona in loop finché non la tocchi/rimuovi, a schermo intero, anche in silenzioso (canale ALARM).
            data: { insistent: true, fullScreen: true },
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: APPOINTMENT_CHANNEL, delivery: 'alarmClock' },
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

export type NotificationDiagnostics = {
  granted: boolean;
  pending: number;
  /** null se non applicabile (iOS, web, Expo Go, Android < 12). */
  exactAlarms: boolean | null;
};

const exactAlarmsApplicable = () => Platform.OS === 'android' && customSoundsSupported();

/** Stato reale lato sistema: serve a distinguere "non pianificata" da "pianificata ma non consegnata". */
export async function getNotificationDiagnostics(): Promise<NotificationDiagnostics> {
  if (!notificationsSupported) return { granted: false, pending: 0, exactAlarms: null };
  const [perm, pending, exact] = await Promise.all([
    Notifications.getPermissionsAsync(),
    Notifications.getAllScheduledNotificationsAsync(),
    exactAlarmsApplicable() ? Notifications.getExactAlarmPermissionsAsync() : Promise.resolve(null),
  ]);
  return { granted: perm.granted, pending: pending.length, exactAlarms: exact ? exact.granted : null };
}

/** Apre la schermata di sistema per consentire gli orari esatti; l'utente decide lì. */
export async function requestExactAlarms(): Promise<boolean> {
  if (!exactAlarmsApplicable()) return true;
  return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
}

/** Toglie dal pannello le notifiche già consegnate del farmaco (es. quando l'allarme è già mostrato in app). */
export async function dismissPresentedFor(medicineId: string): Promise<void> {
  if (!notificationsSupported) return;
  const presented = await Notifications.getPresentedNotificationsAsync();
  await Promise.all(
    presented
      .filter((n) => (n.request.content.data as { medicineId?: string } | null)?.medicineId === medicineId)
      .map((n) => Notifications.dismissNotificationAsync(n.request.identifier)),
  );
}

/**
 * Ripetizioni al minuto dopo l'orario del farmaco: una suoneria breve a notifica (non in loop), che continua
 * finché l'utente non segna il farmaco come "assunta" nell'app.
 */
export async function scheduleFollowUps(m: Medicine, now: Date, takenKey?: string): Promise<string[]> {
  if (!notificationsSupported) return [];
  const ids: string[] = [];
  try {
    for (const date of pendingFollowUps(m.time, now, takenKey)) {
      ids.push(
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `Hai preso ${m.name}?`,
            body: 'Apri l\'app e segna il farmaco come assunta per fermare i promemoria.',
            sound: customSoundsSupported() ? soundFileFor(m.ringtone) : 'default',
            data: { medicineId: m.id, followUp: true },
            categoryIdentifier: MEDICINE_CATEGORY,
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: channelIdFor(m.ringtone) },
        }),
      );
    }
  } catch (e) {
    await cancelNotifications(ids); // niente ripetizioni parziali orfane
    throw e;
  }
  return ids;
}

/** Annulla TUTTE le ripetizioni in coda del farmaco, cercate per `medicineId` (non solo per gli id salvati: niente orfane). */
export async function silenceFollowUps(medicineId: string): Promise<void> {
  if (!notificationsSupported) return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => {
        const data = n.content.data as { medicineId?: string; followUp?: boolean } | null;
        return data?.medicineId === medicineId && data.followUp === true;
      })
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}
