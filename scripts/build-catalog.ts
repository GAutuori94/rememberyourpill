// Uso: node --experimental-strip-types scripts/build-catalog.ts [output.json]
// Scarica il registro AIFA (~80 MB, aggiornato ogni giorno) e produce un catalogo compatto per l'app.
import { createWriteStream, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createInterface } from 'node:readline';
import { createReadStream } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCatalog } from '../src/catalog/build.ts';

const URL_AIFA = 'https://drive.aifa.gov.it/farmaci/confezioni_fornitura.csv';
const out = process.argv[2] ?? 'assets/catalog.json';
const tmp = join(tmpdir(), 'aifa_confezioni_fornitura.csv');

const res = await fetch(URL_AIFA, { signal: AbortSignal.timeout(300_000) });
if (!res.ok || !res.body) throw new Error(`Download AIFA fallito: HTTP ${res.status}`);
await pipeline(Readable.fromWeb(res.body as never), createWriteStream(tmp));

const lines: string[] = [];
for await (const line of createInterface({ input: createReadStream(tmp, 'utf8'), crlfDelay: Infinity })) lines.push(line);

const catalog = buildCatalog(lines);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(catalog));
console.log(`Catalogo: ${catalog.items.length} farmaci -> ${out}`);
