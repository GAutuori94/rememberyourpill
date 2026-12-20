import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import type { RingtoneId } from '../domain/types';

const SOURCES: Record<RingtoneId, number> = {
  classic: require('../../assets/sounds/classic.wav'),
  chime: require('../../assets/sounds/chime.wav'),
  pulse: require('../../assets/sounds/pulse.wav'),
  soft: require('../../assets/sounds/soft.wav'),
};

let current: AudioPlayer | null = null;

export function previewRingtone(id: RingtoneId): void {
  current?.remove();
  current = createAudioPlayer(SOURCES[id]);
  current.play();
}
