import app from '../app.json';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const withFullScreenAlarm = require('../plugins/withFullScreenAlarm') as (config: unknown) => unknown;

jest.mock('expo/config-plugins', () => ({
  withAndroidManifest: (config: { modResults?: unknown }, fn: (c: unknown) => unknown) => fn(config),
}));

const manifest = (activities: { $: Record<string, string> }[]) => ({ modResults: { manifest: { application: [{ activity: activities }] } } });

describe('allarme a schermo intero', () => {
  it('dichiara il permesso e il plugin nella configurazione', () => {
    expect(app.expo.android.permissions).toContain('android.permission.USE_FULL_SCREEN_INTENT');
    expect(app.expo.plugins).toContain('./plugins/withFullScreenAlarm');
  });
  it('la MainActivity può comparire sopra la schermata di blocco e accende lo schermo', () => {
    const main = { $: { 'android:name': '.MainActivity' } };
    withFullScreenAlarm(manifest([{ $: { 'android:name': '.Other' } }, main]));
    expect(main.$).toMatchObject({ 'android:showWhenLocked': 'true', 'android:turnScreenOn': 'true' });
  });
  it('lancia se la MainActivity non esiste', () => {
    expect(() => withFullScreenAlarm(manifest([{ $: { 'android:name': '.Other' } }]))).toThrow(/MainActivity/);
  });
});
