import { readFileSync } from 'node:fs';
import eas from '../eas.json';

const workflow = readFileSync('.github/workflows/update-catalog.yml', 'utf8');
const CATALOG_URL = 'https://raw.githubusercontent.com/GAutuori94/rememberyourpill/catalog/catalog.json';

describe('configurazione EAS per il rilascio', () => {
  it('la build di produzione Android è un app bundle (richiesto da Google Play)', () => {
    expect(eas.build.production.android.buildType).toBe('app-bundle');
    expect(eas.build.production.autoIncrement).toBe(true);
  });
  it('produzione e preview scaricano il catalogo dal branch pubblicato dal workflow', () => {
    expect(eas.build.production.env.EXPO_PUBLIC_CATALOG_URL).toBe(CATALOG_URL);
    expect(eas.build.preview.env.EXPO_PUBLIC_CATALOG_URL).toBe(CATALOG_URL);
    expect(workflow).toContain('git push --force origin catalog');
    expect(workflow).toContain('cp out/catalog.json catalog.json');
  });
  it('il primo invio allo store resta una bozza sul test interno', () => {
    expect(eas.submit.production.android).toEqual({ track: 'internal', releaseStatus: 'draft' });
  });
});
