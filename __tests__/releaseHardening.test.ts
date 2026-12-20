import app from '../app.json';
import { readFileSync } from 'node:fs';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const withProfile = require('../app.config.js') as (ctx: { config: typeof app.expo }) => typeof app.expo;

describe('hardening del rilascio Android', () => {
  const original = process.env.EAS_BUILD_PROFILE;
  afterEach(() => {
    if (original === undefined) delete process.env.EAS_BUILD_PROFILE;
    else process.env.EAS_BUILD_PROFILE = original;
  });

  it('niente backup automatico dei dati (nomi dei farmaci) su Google Drive', () => {
    expect(app.expo.android.allowBackup).toBe(false);
  });
  it('blocca i permessi di archiviazione che l\'app non usa', () => {
    expect(app.expo.android.blockedPermissions).toEqual(
      expect.arrayContaining(['android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE']),
    );
  });
  it('l\'audio non richiede microfono né servizio in primo piano', () => {
    const audio = app.expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-audio') as [string, Record<string, unknown>];
    expect(audio[1]).toMatchObject({ microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false });
  });
  it('in produzione si rimuove anche SYSTEM_ALERT_WINDOW; negli altri profili no', () => {
    process.env.EAS_BUILD_PROFILE = 'production';
    expect(withProfile({ config: app.expo }).android.blockedPermissions).toContain('android.permission.SYSTEM_ALERT_WINDOW');
    process.env.EAS_BUILD_PROFILE = 'development';
    expect(withProfile({ config: app.expo }).android.blockedPermissions).not.toContain('android.permission.SYSTEM_ALERT_WINDOW');
  });
  it('le azioni GitHub sono fissate a un commit preciso', () => {
    const wf = readFileSync('.github/workflows/update-catalog.yml', 'utf8');
    expect(wf).toMatch(/actions\/checkout@[0-9a-f]{40}/);
    expect(wf).toMatch(/actions\/setup-node@[0-9a-f]{40}/);
  });
});
