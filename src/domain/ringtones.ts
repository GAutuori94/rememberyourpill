import type { RingtoneId } from './types';

export const RINGTONES: { id: RingtoneId; label: string; file: string }[] = [
  { id: 'classic', label: 'Classica', file: 'classic.wav' },
  { id: 'chime', label: 'Campanella', file: 'chime.wav' },
  { id: 'pulse', label: 'Impulso', file: 'pulse.wav' },
  { id: 'soft', label: 'Morbida', file: 'soft.wav' },
];

export const DEFAULT_RINGTONE: RingtoneId = 'classic';

/** Su Android 8+ il suono è una proprietà del canale: un canale per suoneria. */
export function channelIdFor(id: RingtoneId): string {
  return `reminder-${id}`;
}

export function soundFileFor(id: RingtoneId): string {
  const r = RINGTONES.find((x) => x.id === id);
  if (!r) throw new Error(`Suoneria sconosciuta: ${id}`);
  return r.file;
}
