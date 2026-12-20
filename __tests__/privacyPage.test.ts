import { readFileSync } from 'node:fs';
import app from '../app.json';
import { PRIVACY_POLICY_URL } from '../src/config';

const html = readFileSync('docs/index.html', 'utf8');
const manifestPermissions = app.expo.android.permissions;

describe('informativa sulla privacy', () => {
  it('è in italiano, ha titolo e dichiara l\'avvertenza medica', () => {
    expect(html).toContain('<html lang="it">');
    expect(html).toContain('Informativa sulla privacy');
    expect(html).toContain('non è un dispositivo medico');
  });
  it('cita la fonte AIFA con la licenza e il servizio di rete usato', () => {
    expect(html).toContain('CC BY 4.0');
    expect(html).toContain('raw.githubusercontent.com');
  });
  it('è coerente con i permessi dichiarati e con l\'assenza di backup', () => {
    expect(manifestPermissions).toContain('android.permission.USE_FULL_SCREEN_INTENT');
    expect(manifestPermissions).toContain('android.permission.SCHEDULE_EXACT_ALARM');
    expect(html).toContain('Notifiche a schermo intero');
    expect(html).toContain('Sveglie e promemoria');
    expect(app.expo.android.allowBackup).toBe(false);
    expect(html).toContain('backup automatici');
  });
  it('non dichiara permessi che l\'app non ha (microfono, posizione, ecc.)', () => {
    expect(manifestPermissions.join()).not.toMatch(/RECORD_AUDIO|LOCATION|CAMERA|CONTACTS/);
  });
  it('indica un contatto per la privacy (segnaposto o indirizzo email)', () => {
    expect(html).toMatch(/\[INSERIRE EMAIL DI CONTATTO\]|[\w.+-]+@[\w-]+\.[\w.]+/);
  });
  it('l\'indirizzo usato nell\'app coincide con quello indicato negli appunti per Play Console', () => {
    expect(readFileSync('store/data-safety.md', 'utf8')).toContain(PRIVACY_POLICY_URL);
  });
});
