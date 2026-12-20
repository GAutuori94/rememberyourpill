import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import type { RingtoneId } from '../domain/types';

const SOURCES: Record<RingtoneId, number> = {
  classic: require('../../assets/sounds/classic.wav'),
  chime: require('../../assets/sounds/chime.wav'),
  pulse: require('../../assets/sounds/pulse.wav'),
  soft: require('../../assets/sounds/soft.wav'),
};

let current: AudioPlayer | null = null;

/** remove() libera solo la memoria e non garantisce che la riproduzione si fermi: prima va messo in pausa. */
function halt(player: AudioPlayer | null): void {
  if (!player) return;
  player.loop = false;
  player.pause();
  player.remove();
}

export function previewRingtone(id: RingtoneId): void {
  halt(current);
  current = createAudioPlayer(SOURCES[id]);
  current.play();
}

let looping: AudioPlayer | null = null;

/** Suoneria in loop mentre l'app è aperta e un allarme non è stato interrotto. */
export function startRingtoneLoop(id: RingtoneId): void {
  stopRingtoneLoop();
  looping = createAudioPlayer(SOURCES[id]);
  looping.loop = true;
  looping.play();
}

export function stopRingtoneLoop(): void {
  const player = looping;
  looping = null;
  halt(player);
}
