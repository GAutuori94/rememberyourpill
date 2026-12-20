import type { Catalog, CatalogItem } from '../domain/types';

/** Parser CSV minimale per righe singole con separatore ';' e campi tra virgolette ("" = escape). */
export function parseCsvLine(line: string, sep = ';'): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQuotes) {
      if (c === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else inQuotes = false;
      } else cur += c;
    } else if (c === '"') inQuotes = true;
    else if (c === sep) {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out;
}

const REQUIRED = ['COD_FARMACO', 'DENOMINAZIONE', 'STATO_AMMINISTRATIVO', 'FORMA', 'CODICE_ATC', 'PA_ASSOCIATI'];

/**
 * Riduce il registro AIFA "confezioni_fornitura" (una riga per confezione) a un elenco
 * di farmaci autorizzati, uno per COD_FARMACO. Lancia se le colonne attese mancano,
 * così un cambio di formato AIFA non produce un catalogo vuoto in silenzio.
 */
export function buildCatalog(lines: Iterable<string>, now = new Date()): Catalog {
  const iter = lines[Symbol.iterator]();
  const first = iter.next();
  if (first.done) throw new Error('CSV AIFA vuoto');
  const header = parseCsvLine(first.value.replace(/^\uFEFF/, ''));
  const idx = Object.fromEntries(REQUIRED.map((k) => [k, header.indexOf(k)]));
  const missing = REQUIRED.filter((k) => idx[k] < 0);
  if (missing.length) throw new Error(`Colonne AIFA mancanti: ${missing.join(', ')}`);

  const seen = new Set<string>();
  const seenItems = new Set<string>(); // più COD_FARMACO possono avere stessa denominazione/forma/ATC/principio attivo
  const items: CatalogItem[] = [];
  for (let step = iter.next(); !step.done; step = iter.next()) {
    const line = step.value;
    if (!line.trim()) continue;
    const row = parseCsvLine(line);
    if (row.length < header.length) continue;
    if (row[idx.STATO_AMMINISTRATIVO] !== 'Autorizzata') continue;
    const code = row[idx.COD_FARMACO];
    if (seen.has(code)) continue;
    seen.add(code);
    const item = {
      n: row[idx.DENOMINAZIONE].trim(),
      p: row[idx.PA_ASSOCIATI].trim(),
      f: row[idx.FORMA].trim(),
      a: row[idx.CODICE_ATC].trim(),
    };
    const itemKey = `${item.n}|${item.p}|${item.f}|${item.a}`;
    if (seenItems.has(itemKey)) continue;
    seenItems.add(itemKey);
    items.push(item);
  }
  if (items.length === 0) throw new Error('Nessun farmaco autorizzato estratto dal CSV AIFA');
  items.sort((x, y) => x.n.localeCompare(y.n, 'it'));
  return {
    generatedAt: now.toISOString(),
    source: 'AIFA - confezioni_fornitura (CC-BY 4.0)',
    items,
  };
}
