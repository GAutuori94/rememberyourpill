import * as Notifications from 'expo-notifications';
import { notificationsSupported, TAKEN_ACTION } from './notifications';
import { setTaken } from './alarm';
import { loadMedicines } from './storage';

/** Pulsante "Assunta" della notifica: segna la dose a cui la notifica si riferisce. */
export async function handleNotificationResponse(r: Notifications.NotificationResponse | null): Promise<void> {
  if (!r || r.actionIdentifier !== TAKEN_ACTION) return;
  const id = (r.notification.request.content.data as { medicineId?: string } | null)?.medicineId;
  const med = (await loadMedicines()).find((m) => m.id === id);
  if (med) {
    const date = r.notification.date; // ms su Android, secondi su iOS
    await setTaken(med, true, new Date(), new Date(date < 1e12 ? date * 1000 : date));
  }
  Notifications.clearLastNotificationResponse(); // altrimenti verrebbe rielaborata al prossimo avvio
}

/** Risposta con cui l'app è stata aperta (app chiusa al momento del tocco). */
export async function handleLastNotificationResponse(): Promise<void> {
  if (!notificationsSupported) return;
  await handleNotificationResponse(Notifications.getLastNotificationResponse());
}

export function listenForTakenAction(onError: (e: unknown) => void): () => void {
  if (!notificationsSupported) return () => undefined;
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    handleNotificationResponse(r).catch(onError);
  });
  return () => sub.remove();
}
