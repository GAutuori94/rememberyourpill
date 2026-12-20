import { Platform } from 'react-native';
import { isRunningInExpoGo } from 'expo';

export const isExpoGo = () => isRunningInExpoGo();

/**
 * I file audio personalizzati sono inclusi solo in una development/production build:
 * in Expo Go non esistono e la creazione del canale Android con `sound` fallisce.
 */
export const customSoundsSupported = () => Platform.OS !== 'web' && !isExpoGo();

/** Da Android 14 l'allarme a schermo intero va consentito a mano nelle impostazioni dell'app. */
export const needsFullScreenPermission = () => Platform.OS === 'android' && Number(Platform.Version) >= 34 && !isExpoGo();
