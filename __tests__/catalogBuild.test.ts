import { buildCatalog, parseCsvLine } from '../src/catalog/build';

const H = '"CODICE_AIC";"COD_FARMACO";"COD_CONFEZIONE";"DENOMINAZIONE";"DESCRIZIONE";"CODICE_DITTA";"RAGIONE_SOCIALE";"STATO_AMMINISTRATIVO";"TIPO_PROCEDURA";"FORMA";"CODICE_ATC";"PA_ASSOCIATI";"FORNITURA";"LINK_FI";"LINK_RCP"';
const row = (cod: string, name: string, stato: string, pa = 'PARACETAMOLO') =>
  `"${cod}045";"${cod}";"045";"${name}";"20 CPR";1;"DITTA; SRL";"${stato}";"Nazionale";"Compressa";"N02BE01";"${pa}";"OTC";"x";"y"`;

describe('parseCsvLine', () => {
  it('gestisce separatori e virgolette escape dentro i campi', () => {
    expect(parseCsvLine('"a;b";"say ""hi""";c')).toEqual(['a;b', 'say "hi"', 'c']);
  });
  it('mantiene i campi vuoti', () => expect(parseCsvLine('a;;b')).toEqual(['a', '', 'b']));
});

describe('buildCatalog', () => {
  it('deduplica per COD_FARMACO, filtra i non autorizzati e ordina', () => {
    const c = buildCatalog([H, row('2', 'ZETA', 'Autorizzata'), row('1', 'ALFA', 'Autorizzata'), row('1', 'ALFA', 'Autorizzata'), row('3', 'REVOCATO', 'Revocata'), ''], new Date('2027-01-01T00:00:00Z'));
    expect(c.items.map((i) => i.n)).toEqual(['ALFA', 'ZETA']);
    expect(c.items[0]).toEqual({ n: 'ALFA', p: 'PARACETAMOLO', f: 'Compressa', a: 'N02BE01' });
    expect(c.generatedAt).toBe('2027-01-01T00:00:00.000Z');
  });
  it('elimina i duplicati con stessa denominazione, forma, ATC e principio attivo ma COD_FARMACO diverso', () => {
    const c = buildCatalog([H, row('1', 'PICRICUM ACIDUM', 'Autorizzata'), row('2', 'PICRICUM ACIDUM', 'Autorizzata'), row('3', 'PICRICUM ACIDUM', 'Autorizzata', 'ALTRO PA')]);
    expect(c.items.map((i) => i.p).sort()).toEqual(['ALTRO PA', 'PARACETAMOLO']);
  });
  it('ignora righe troncate', () => {
    expect(buildCatalog([H, '"x";"y"', row('1', 'ALFA', 'Autorizzata')]).items).toHaveLength(1);
  });
  it('lancia se mancano colonne attese (cambio formato AIFA)', () => {
    expect(() => buildCatalog(['"A";"B"', '"1";"2"'])).toThrow(/Colonne AIFA mancanti/);
  });
  it('lancia se il CSV è vuoto o senza farmaci autorizzati', () => {
    expect(() => buildCatalog([])).toThrow();
    expect(() => buildCatalog([H, row('1', 'X', 'Revocata')])).toThrow(/Nessun farmaco/);
  });
});
