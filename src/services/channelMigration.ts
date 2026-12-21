import { Platform } from 'react-native';
import { cancelNotifications, deleteLegacyChannels, notificationsSupported, scheduleMedicine, setupNotifications } from './notifications';
import { getFlag, loadMedicines, saveMedicines, setFlag } from './storage';

const FLAG = 'alarmChannelsV2';

/**
 * Una tantum: le notifiche giornaliere già pianificate puntano ai vecchi canali `reminder-*` (stream notifiche, muti in silenzioso).
 * Le ripianifica sui canali `alarm-*` e solo dopo elimina i vecchi; le ripetizioni sono rinnovate subito dopo da rearmAllFollowUps.
 */
export async function migrateToAlarmChannels(): Promise<void> {
  if (!notificationsSupported || Platform.OS !== 'android') return;
  if (await getFlag(FLAG)) return;
  await setupNotifications();
  const meds = await loadMedicines();
  const created: string[] = [];
  try {
    const next = [];
    for (const m of meds) {
      const ids = await scheduleMedicine(m);
      created.push(...ids);
      next.push({ ...m, notificationIds: ids });
    }
    await saveMedicines(next);
  } catch (e) {
    await cancelNotifications(created); // niente doppioni se la migrazione fallisce a metà
    throw e;
  }
  await cancelNotifications(meds.flatMap((m) => m.notificationIds));
  await deleteLegacyChannels();
  await setFlag(FLAG);
}
