import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import * as Notifications from 'expo-notifications';
import { scheduleFollowUps, scheduleMedicine } from '../src/services/notifications';
import { Platform } from 'react-native';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { patchBuilderSource } = require('../plugins/patchInsistent') as { patchBuilderSource: (s: string) => string };

jest.mock('expo', () => ({ isRunningInExpoGo: () => false }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  scheduleNotificationAsync: jest.fn(async () => 'id'),
}));

const builderPath = join(
  dirname(require.resolve('expo-notifications/package.json')),
  'android/src/main/java/expo/modules/notifications/notifications/presentation/builders/ExpoNotificationBuilder.kt',
);

describe('patch FLAG_INSISTENT', () => {
  const original = readFileSync(builderPath, 'utf8');

  it('si applica al sorgente reale installato di expo-notifications', () => {
    const patched = patchBuilderSource(original);
    expect(patched).toContain('Notification.FLAG_INSISTENT');
    expect(patched).toContain('builder.setFullScreenIntent(fullScreen, true)');
    expect(patched).toContain('NotificationCompat.CATEGORY_ALARM');
    expect(patched).toContain('content.body?.optBoolean("fullScreen", false) == true');
    expect(patched).toContain('content.body?.optBoolean("insistent", false) == true');
    expect(patched.match(/return built/g)).toHaveLength(1);
    expect(patched.match(/return builder\.build\(\)/g)).toBeNull();
  });
  it('è idempotente', () => {
    const once = patchBuilderSource(original);
    expect(patchBuilderSource(once)).toBe(once);
  });
  it('il full-screen intent viene impostato PRIMA di builder.build()', () => {
    const patched = patchBuilderSource(original);
    expect(patched.indexOf('setFullScreenIntent')).toBeGreaterThan(-1);
    expect(patched.indexOf('setFullScreenIntent')).toBeLessThan(patched.indexOf('val built = builder.build()'));
  });
  it('si aggiorna anche un sorgente già patchato solo con insistent (vecchia patch)', () => {
    const onlyInsistent = patchBuilderSource(original).replace(/ {4}\/\/ Aggiunto da plugins\/withInsistentNotifications: allarme[\s\S]*?\n {4}val built/, '    val built');
    expect(onlyInsistent).not.toContain('setFullScreenIntent');
    const upgraded = patchBuilderSource(onlyInsistent);
    expect(upgraded).toContain('setFullScreenIntent');
    expect(upgraded.match(/FLAG_INSISTENT/g)).toHaveLength(1);
  });
  it('lancia se il punto di innesto non esiste più (libreria aggiornata)', () => {
    expect(() => patchBuilderSource('class X { fun build() {} }')).toThrow(/punto di innesto/);
  });
});

describe('compilazione dal sorgente', () => {
  it('expo-notifications è compilato dal sorgente: l\'AAR precompilato ignorerebbe la patch', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pkg = require('../package.json') as { expo?: { autolinking?: { android?: { buildFromSource?: string[] } } } };
    expect(pkg.expo?.autolinking?.android?.buildFromSource).toContain('expo-notifications');
  });
});

describe('le notifiche dei farmaci sono insistenti', () => {
  const med = { id: 'm1', name: 'X', source: 'manual' as const, time: '08:00', ringtone: 'chime' as const, notificationIds: [], followUpIds: [] };
  beforeEach(() => {
    jest.clearAllMocks();
    jest.replaceProperty(Platform, 'OS', 'android');
  });
  afterEach(() => jest.restoreAllMocks());
  it('la giornaliera principale ha data.insistent', async () => {
    await scheduleMedicine(med);
    const content = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0].content;
    expect(content.data).toEqual({ medicineId: 'm1', insistent: true, fullScreen: true });
    // Né fissa né con autoDismiss disattivato: sia il tocco sia lo swipe la rimuovono (e fermano il loop).
    expect(content.sticky).toBeUndefined();
    expect(content.autoDismiss).toBeUndefined();
  });
  it('le ripetizioni al minuto non sono insistenti né a schermo intero (una suoneria breve a notifica)', async () => {
    await scheduleFollowUps(med, new Date(2027, 0, 10, 7, 0, 0));
    const content = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0].content;
    expect(content.data).toEqual({ medicineId: 'm1', followUp: true });
    expect(content.sticky).toBeUndefined();
    expect(content.autoDismiss).toBeUndefined();
  });
});
