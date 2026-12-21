import { Platform } from 'react-native';
import { cancelNotifications, deleteLegacyChannels, notificationsSupported, scheduleAppointment, scheduleMedicine, setupNotifications } from './notifications';
import { getFlag, loadAppointments, loadMedicines, saveAppointments, saveMedicines, setFlag } from './storage';

const FLAG = 'alarmChannelsV3';

/**
 * Una tantum: le notifiche già pianificate (farmaci e appuntamenti) puntano ai vecchi canali (stream notifiche, muti in silenzioso).
 * Le ripianifica sui canali `alarm-*` e solo dopo elimina i vecchi; le ripetizioni dei farmaci sono rinnovate subito dopo da rearmAllFollowUps.
 */
export async function migrateToAlarmChannels(): Promise<void> {
  if (!notificationsSupported || Platform.OS !== 'android') return;
  if (await getFlag(FLAG)) return;
  await setupNotifications();
  const [meds, appointments] = await Promise.all([loadMedicines(), loadAppointments()]);
  const created: string[] = [];
  try {
    const nextMeds = [];
    for (const m of meds) {
      const ids = await scheduleMedicine(m);
      created.push(...ids);
      nextMeds.push({ ...m, notificationIds: ids });
    }
    const nextAppointments = [];
    for (const a of appointments) {
      const ids = await scheduleAppointment(a);
      created.push(...ids);
      nextAppointments.push({ ...a, notificationIds: ids });
    }
    await saveMedicines(nextMeds);
    await saveAppointments(nextAppointments);
  } catch (e) {
    await cancelNotifications(created); // niente doppioni se la migrazione fallisce a metà
    throw e;
  }
  await cancelNotifications([...meds.flatMap((m) => m.notificationIds), ...appointments.flatMap((a) => a.notificationIds)]);
  await deleteLegacyChannels();
  await setFlag(FLAG);
}
