import type { RingtoneId } from './types';

export const RINGTONES: { id: RingtoneId; label: string; file: string }[] = [
  { id: 'classic', label: 'Classica', file: 'classic.wav' },
  { id: 'chime', label: 'Campanella', file: 'chime.wav' },
  { id: 'pulse', label: 'Impulso', file: 'pulse.wav' },
  { id: 'soft', label: 'Morbida', file: 'soft.wav' },
];

export const DEFAULT_RINGTONE: RingtoneId = 'classic';

/**
 * Su Android 8+ suono e audio attributes sono proprietà del canale e, una volta creato, non si modificano:
 * per passare allo stream ALARM serve un id nuovo (`alarm-`), i vecchi `reminder-` vengono eliminati.
 */
export function channelIdFor(id: RingtoneId): string {
  return `alarm-${id}`;
}

export function legacyChannelIdFor(id: RingtoneId): string {
  return `reminder-${id}`;
}

export function soundFileFor(id: RingtoneId): string {
  const r = RINGTONES.find((x) => x.id === id);
  if (!r) throw new Error(`Suoneria sconosciuta: ${id}`);
  return r.file;
}
