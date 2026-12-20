import { normalize, searchCatalog, titleCase } from '../src/domain/drugSearch';
import type { CatalogItem } from '../src/domain/types';

const items: CatalogItem[] = [
  { n: 'TACHIPIRINA', p: 'PARACETAMOLO', f: 'Compressa', a: 'N02BE01' },
  { n: 'PARACETAMOLO DOC', p: 'PARACETAMOLO', f: 'Compressa', a: 'N02BE01' },
  { n: 'ASPIRINA', p: 'ACIDO ACETILSALICILICO', f: 'Compressa', a: 'N02BA01' },
  { n: 'CAFFÈ TEST', p: 'CAFFEINA', f: 'Compressa', a: 'X' },
];

describe('drugSearch', () => {
  it('normalize rimuove accenti e maiuscole', () => expect(normalize('  CAFFÈ ')).toBe('caffe'));
  it('titleCase gestisce separatori', () => expect(titleCase('ACIDO ACETILSALICILICO/CAFFEINA')).toBe('Acido Acetilsalicilico/Caffeina'));
  it('query troppo corta non restituisce nulla', () => expect(searchCatalog(items, 'a')).toEqual([]));
  it('privilegia prefisso del nome, poi principio attivo', () => {
    const r = searchCatalog(items, 'paracetamolo');
    expect(r.map((i) => i.n)).toEqual(['PARACETAMOLO DOC', 'TACHIPIRINA']);
  });
  it('è insensibile ad accenti', () => expect(searchCatalog(items, 'caffe')[0].n).toBe('CAFFÈ TEST'));
  it('rispetta il limite', () => expect(searchCatalog(items, 'ina', 1)).toHaveLength(1));
  it('nessun match', () => expect(searchCatalog(items, 'zzzz')).toEqual([]));
});
