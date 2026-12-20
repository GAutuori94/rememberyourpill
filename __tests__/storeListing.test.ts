import { readFileSync } from 'node:fs';
import app from '../app.json';

const read = (f: string) => readFileSync(`store/${f}`, 'utf8');

describe('materiali per Play Store', () => {
  it('la descrizione breve rispetta il limite di 80 caratteri', () => {
    expect(read('short-description.txt').trim().length).toBeLessThanOrEqual(80);
  });
  it('la descrizione lunga rispetta il limite di 4000 caratteri e contiene avvertenza e fonte', () => {
    const text = read('full-description.txt');
    expect(text.length).toBeLessThanOrEqual(4000);
    expect(text).toContain('non è un dispositivo medico');
    expect(text).toContain('AIFA');
    expect(text).toContain('CC BY 4.0');
  });
  it('le giustificazioni coprono ogni permesso soggetto a dichiarazione', () => {
    const doc = read('permissions-justification.md');
    for (const p of ['USE_FULL_SCREEN_INTENT', 'SCHEDULE_EXACT_ALARM']) {
      expect(app.expo.android.permissions).toContain(`android.permission.${p}`);
      expect(doc).toContain(p);
    }
  });
  it('gli appunti sulla sicurezza dei dati sono coerenti con la configurazione', () => {
    const doc = read('data-safety.md');
    expect(doc).toContain('nessuno');
    expect(app.expo.android.allowBackup).toBe(false);
    expect(doc).toContain('allowBackup: false');
  });
});
