import type { CatalogItem } from './types';

export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|[\s\-/(])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

/** Ranking: prefisso sul nome > nome contiene > principio attivo contiene. */
export function searchCatalog(items: CatalogItem[], query: string, limit = 20): CatalogItem[] {
  const q = normalize(query);
  if (q.length < 2) return [];
  const prefix: CatalogItem[] = [];
  const nameHit: CatalogItem[] = [];
  const ingredientHit: CatalogItem[] = [];
  for (const item of items) {
    const name = normalize(item.n);
    if (name.startsWith(q)) prefix.push(item);
    else if (name.includes(q)) nameHit.push(item);
    else if (normalize(item.p).includes(q)) ingredientHit.push(item);
    if (prefix.length >= limit) break;
  }
  return [...prefix, ...nameHit, ...ingredientHit].slice(0, limit);
}
