import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import type { Catalog } from '../domain/types';
import bundled from '../../assets/catalog.json';

// URL del catalogo aggiornato ogni giorno dalla pipeline (vedi .github/workflows/update-catalog.yml).
const REMOTE_URL = process.env.EXPO_PUBLIC_CATALOG_URL;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 20_000;
// Limiti difensivi: il catalogo arriva dalla rete e non deve poter esaurire memoria o spazio.
const MAX_BYTES = 20 * 1024 * 1024;
const MAX_ITEMS = 100_000;
// Il principio attivo dei vaccini/associazioni può superare 1.600 caratteri: i limiti sono per campo.
const MAX_LEN = { n: 200, p: 4000, f: 200, a: 50 } as const;

const cacheFile = () => new File(new Directory(Paths.document), 'catalog.json');

const isField = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;

export function assertCatalog(value: unknown): Catalog {
  const c = value as Partial<Catalog> | null;
  const valid =
    !!c &&
    typeof c.generatedAt === 'string' &&
    !Number.isNaN(Date.parse(c.generatedAt)) &&
    Array.isArray(c.items) &&
    c.items.length > 0 &&
    c.items.length <= MAX_ITEMS &&
    c.items.every(
      (i) => !!i && isField(i.n, MAX_LEN.n) && i.n.length > 0 && isField(i.p, MAX_LEN.p) && isField(i.f, MAX_LEN.f) && isField(i.a, MAX_LEN.a),
    );
  if (!valid) throw new Error('Catalogo farmaci non valido');
  return c as Catalog;
}

export type CatalogState = { catalog: Catalog; refreshError?: string };

/** Cache locale se presente, altrimenti snapshot incluso nell'app; poi aggiorna in rete se scaduto. */
export async function loadCatalog(): Promise<CatalogState> {
  const useCache = Platform.OS !== 'web'; // expo-file-system non esiste sul web
  const file = useCache ? cacheFile() : null;
  let catalog: Catalog = assertCatalog(bundled);
  if (file?.exists) {
    try {
      const cached = assertCatalog(JSON.parse(await file.text()));
      if (Date.parse(cached.generatedAt) > Date.parse(catalog.generatedAt)) catalog = cached;
    } catch {
      file.delete(); // cache corrotta: si ricade sullo snapshot incluso
    }
  }
  if (REMOTE_URL && !REMOTE_URL.startsWith('https://')) {
    return { catalog, refreshError: 'URL del catalogo non sicuro: serve https' };
  }
  if (!REMOTE_URL || Date.now() - Date.parse(catalog.generatedAt) < MAX_AGE_MS) return { catalog };
  try {
    const res = await fetch(REMOTE_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (Number(res.headers?.get('content-length') ?? 0) > MAX_BYTES) throw new Error('Catalogo troppo grande');
    const fresh = assertCatalog(await res.json());
    if (file) {
      if (!file.exists) file.create();
      file.write(JSON.stringify(fresh));
    }
    return { catalog: fresh };
  } catch (e) {
    return { catalog, refreshError: e instanceof Error ? e.message : String(e) };
  }
}
