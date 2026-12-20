import catalog from '../assets/catalog.json';
import { assertCatalog } from '../src/services/catalog';
import { RINGTONES } from '../src/domain/ringtones';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

describe('asset inclusi', () => {
  it('lo snapshot del catalogo è valido e cercabile', () => {
    expect(catalog.items.length).toBeGreaterThan(5000);
    expect(Object.keys(catalog.items[0]).sort()).toEqual(['a', 'f', 'n', 'p']);
  });
  it('lo snapshot non contiene voci duplicate (chiavi React uniche nei risultati)', () => {
    const keys = catalog.items.map((i) => `${i.n}|${i.p}|${i.f}|${i.a}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it('lo snapshot incluso supera la validazione applicata al catalogo (anche i principi attivi più lunghi)', () => {
    expect(() => assertCatalog(catalog)).not.toThrow();
  });
  it('ogni suoneria ha il suo file audio', () => {
    for (const r of RINGTONES) expect(existsSync(join(__dirname, '..', 'assets', 'sounds', r.file))).toBe(true);
  });
});
