import type { Medicine } from '../domain/types';
import { activeOccurrence, currentOccurrence, isTaken, occurrenceKey, skippedOccurrence } from '../domain/alarm';
import { loadAcks, loadMedicines, saveAcks, saveMedicines } from './storage';
import { cancelNotifications, dismissPresentedFor, scheduleFollowUps, scheduleMedicine, silenceFollowUps } from './notifications';

/** Pianifica le ripetizioni tenendo conto di ciò che l'utente ha già segnato come assunta. */
export async function armFollowUps(m: Medicine, now = new Date()): Promise<string[]> {
  const acks = await loadAcks();
  return scheduleFollowUps(m, now, acks[m.id]);
}

/** Pianifica l'allarme principale, saltando quello di oggi se è già stato segnato come assunto. */
export async function armAlarm(m: Medicine, now = new Date()): Promise<string[]> {
  const acks = await loadAcks();
  return scheduleMedicine(m, skippedOccurrence(m.time, now, acks[m.id]));
}

export async function findActiveAlarms(now = new Date()): Promise<Medicine[]> {
  const [meds, acks] = await Promise.all([loadMedicines(), loadAcks()]);
  return meds.filter((m) => activeOccurrence(m.time, now, acks[m.id]) !== null);
}

/** Per ogni farmaco: l'occorrenza corrente è già stata segnata come assunta? */
export async function loadTaken(meds: Medicine[], now = new Date()): Promise<Record<string, boolean>> {
  const acks = await loadAcks();
  return Object.fromEntries(meds.map((m) => [m.id, isTaken(m.time, now, acks[m.id])]));
}

// Più operazioni sulle ripetizioni (avvio, assunta) non devono sovrapporsi: leggerebbero/scriverebbero
// la stessa lista farmaci perdendo gli id delle notifiche pianificate dall'altra.
let queue: Promise<unknown> = Promise.resolve();
function serialized<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

async function rearm(id: string, now: Date): Promise<void> {
  const meds = await loadMedicines();
  const next: Medicine[] = [];
  for (const m of meds) {
    if (m.id !== id) {
      next.push(m);
      continue;
    }
    await silenceFollowUps(m.id); // anche quelle orfane, cercate per medicineId
    await cancelNotifications(m.followUpIds);
    const followUpIds = await armFollowUps(m, now);
    // Prima le nuove, poi si annullano le vecchie: il farmaco non resta mai senza allarme.
    const notificationIds = await armAlarm(m, now);
    await cancelNotifications(m.notificationIds);
    next.push({ ...m, notificationIds, followUpIds });
  }
  await saveMedicines(next);
}

/**
 * Flag "assunta": a true ferma ripetizioni, suoneria e notifica dell'occorrenza corrente (e arma quelle di domani);
 * a false lo toglie e, se l'allarme è ancora nella finestra, riprendono le ripetizioni rimaste.
 */
export function setTaken(m: Medicine, taken: boolean, now = new Date()): Promise<void> {
  return serialized(async () => {
    const acks = await loadAcks();
    const key = occurrenceKey(currentOccurrence(m.time, now));
    if (taken) acks[m.id] = key;
    else if (acks[m.id] === key) delete acks[m.id];
    await saveAcks(acks);
    if (taken) await dismissPresentedFor(m.id);
    await rearm(m.id, now);
  });
}

/** Rinnova le ripetizioni di tutti i farmaci; da chiamare all'avvio dell'app. */
export function rearmAllFollowUps(now = new Date()): Promise<void> {
  return serialized(async () => {
    for (const m of await loadMedicines()) await rearm(m.id, now);
  });
}
