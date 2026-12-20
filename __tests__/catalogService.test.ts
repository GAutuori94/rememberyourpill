import type { Catalog } from '../src/domain/types';

const URL = 'https://example.test/catalog.json';
const fresh = (generatedAt: string): Catalog => ({ generatedAt, source: 'remote', items: [{ n: 'B', p: 'Q', f: 'G', a: 'Y' }] });

const mockFs = { exists: false, content: '', writes: 0, deleted: false };
jest.mock('expo-file-system', () => ({
  Paths: { document: 'doc' },
  Directory: class {},
  File: class {
    get exists() {
      return mockFs.exists;
    }
    async text() {
      return mockFs.content;
    }
    create() {
      mockFs.exists = true;
    }
    write(c: string) {
      mockFs.content = c;
      mockFs.writes++;
    }
    delete() {
      mockFs.exists = false;
      mockFs.deleted = true;
    }
  },
}));
jest.mock('../assets/catalog.json', () => ({ generatedAt: '2027-01-01T00:00:00.000Z', source: 'bundled', items: [{ n: 'A', p: 'P', f: 'F', a: 'X' }] }));

function load(remote?: string) {
  jest.resetModules();
  if (remote) process.env.EXPO_PUBLIC_CATALOG_URL = remote;
  else delete process.env.EXPO_PUBLIC_CATALOG_URL;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require('../src/services/catalog') as typeof import('../src/services/catalog')).loadCatalog;
}

const setNow = (iso: string) => jest.spyOn(Date, 'now').mockReturnValue(Date.parse(iso));

beforeEach(() => {
  Object.assign(mockFs, { exists: false, content: '', writes: 0, deleted: false });
  global.fetch = jest.fn() as never;
});
afterEach(() => jest.restoreAllMocks());

describe('loadCatalog', () => {
  it('senza URL remoto usa lo snapshot incluso e non va in rete', async () => {
    setNow('2027-06-01T00:00:00.000Z');
    const state = await load()();
    expect(state.catalog.source).toBe('bundled');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('con snapshot recente (<24 h) non scarica nulla', async () => {
    setNow('2027-01-01T10:00:00.000Z');
    const state = await load(URL)();
    expect(state.catalog.source).toBe('bundled');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('con snapshot vecchio scarica, salva in cache e restituisce il catalogo aggiornato', async () => {
    setNow('2027-02-01T00:00:00.000Z');
    const remote = fresh('2027-02-01T00:00:00.000Z');
    (global.fetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => remote });
    const state = await load(URL)();
    expect(state.catalog).toEqual(remote);
    expect(state.refreshError).toBeUndefined();
    expect(JSON.parse(mockFs.content)).toEqual(remote);
  });

  it('se il download fallisce (es. 404) segnala l\'errore e usa l\'ultima versione disponibile', async () => {
    setNow('2027-02-01T00:00:00.000Z');
    (global.fetch as jest.Mock).mockResolvedValue({ ok: false, status: 404 });
    const state = await load(URL)();
    expect(state.catalog.source).toBe('bundled');
    expect(state.refreshError).toBe('HTTP 404');
    expect(mockFs.writes).toBe(0);
  });

  it('rifiuta un catalogo remoto vuoto o malformato senza sovrascrivere la cache', async () => {
    setNow('2027-02-01T00:00:00.000Z');
    (global.fetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => ({ generatedAt: 'x', items: [] }) });
    const state = await load(URL)();
    expect(state.refreshError).toMatch(/non valido/);
    expect(mockFs.writes).toBe(0);
  });

  it('rifiuta un URL non https senza andare in rete', async () => {
    setNow('2027-02-01T00:00:00.000Z');
    const state = await load('http://example.test/catalog.json')();
    expect(state.refreshError).toMatch(/https/);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('rifiuta una risposta troppo grande dichiarata da content-length', async () => {
    setNow('2027-02-01T00:00:00.000Z');
    (global.fetch as jest.Mock).mockResolvedValue({ ok: true, headers: { get: () => String(50 * 1024 * 1024) }, json: jest.fn() });
    const state = await load(URL)();
    expect(state.refreshError).toBe('Catalogo troppo grande');
    expect(mockFs.writes).toBe(0);
  });

  it.each([
    ['voce con campo non stringa', { generatedAt: '2027-02-01T00:00:00.000Z', source: 'r', items: [{ n: 'A', p: 1, f: 'F', a: 'X' }] }],
    ['nome vuoto', { generatedAt: '2027-02-01T00:00:00.000Z', source: 'r', items: [{ n: '', p: 'P', f: 'F', a: 'X' }] }],
    ['campo troppo lungo', { generatedAt: '2027-02-01T00:00:00.000Z', source: 'r', items: [{ n: 'x'.repeat(301), p: 'P', f: 'F', a: 'X' }] }],
    ['data non valida', { generatedAt: 'ieri', source: 'r', items: [{ n: 'A', p: 'P', f: 'F', a: 'X' }] }],
    ['voce nulla', { generatedAt: '2027-02-01T00:00:00.000Z', source: 'r', items: [null] }],
  ])('rifiuta un catalogo remoto con %s', async (_name, payload) => {
    setNow('2027-02-01T00:00:00.000Z');
    (global.fetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => payload });
    const state = await load(URL)();
    expect(state.refreshError).toMatch(/non valido/);
    expect(mockFs.writes).toBe(0);
  });

  it('usa la cache locale se più recente dello snapshot incluso', async () => {
    setNow('2027-03-01T00:00:00.000Z');
    mockFs.exists = true;
    mockFs.content = JSON.stringify(fresh('2027-02-28T12:00:00.000Z'));
    const state = await load(URL)();
    expect(state.catalog.source).toBe('remote');
    expect(global.fetch).not.toHaveBeenCalled(); // la cache ha meno di 24 h
  });

  it('elimina una cache corrotta e ricade sullo snapshot incluso', async () => {
    setNow('2027-01-01T10:00:00.000Z');
    mockFs.exists = true;
    mockFs.content = '{non json';
    const state = await load(URL)();
    expect(state.catalog.source).toBe('bundled');
    expect(mockFs.deleted).toBe(true);
  });
});
