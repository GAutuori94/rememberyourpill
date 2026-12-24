import { buildHistory, pruneHistory, HISTORY_KEEP_DAYS, type DoseEntry } from '../src/domain/history';
import { daysLeft, isLowStock, shouldWarnStock, stockMessage } from '../src/domain/stock';
import { validateMedicine } from '../src/domain/validation';
import type { Medicine } from '../src/domain/types';

const med = (over: Partial<Medicine> = {}): Medicine => ({
  id: 'm1', name: 'Litio', source: 'manual', time: '08:00', ringtone: 'soft', notificationIds: [], followUpIds: [], ...over,
});
const entry = (day: string, id = 'm1'): DoseEntry => ({ medicineId: id, name: 'Litio', day, time: '08:00', takenAt: day, units: 0 });
const now = new Date(2027, 0, 10, 12, 0, 0);

describe('scorta', () => {
  it('calcola i giorni rimasti e la soglia', () => {
    expect(daysLeft(15, 2)).toBe(7);
    expect(isLowStock({ stock: 8 })).toBe(false);
    expect(isLowStock({ stock: 7 })).toBe(true);
    expect(isLowStock({})).toBe(false);
  });
  it('avvisa solo al superamento della soglia e a scorta finita', () => {
    expect(shouldWarnStock(8, 7)).toBe(true);
    expect(shouldWarnStock(7, 6)).toBe(false);
    expect(shouldWarnStock(1, 0)).toBe(true);
    expect(shouldWarnStock(30, 29)).toBe(false);
  });
  it('messaggi', () => {
    expect(stockMessage(0)).toContain('Scorta finita');
    expect(stockMessage(1)).toContain('circa 1 giorno)');
    expect(stockMessage(5)).toContain('circa 5 giorni');
  });
  it('validazione: facoltativa, a quarti, rifiuta negativi e non numeri', () => {
    const base = med();
    expect(validateMedicine(base)).toEqual([]);
    expect(validateMedicine({ ...base, stock: 30, perDose: 0.5 })).toEqual([]);
    expect(validateMedicine({ ...base, stock: -1 })).toHaveLength(1);
    expect(validateMedicine({ ...base, stock: NaN, perDose: 0 })).toHaveLength(2);
  });
});

describe('storico', () => {
  const statuses = (h: ReturnType<typeof buildHistory>) => h.map((d) => [d.day, d.items[0].status]);

  it('distingue assunta, non segnata e più tardi a partire dalla creazione del farmaco', () => {
    const m = med({ createdAt: new Date(2027, 0, 8, 7, 0).toISOString(), time: '20:00' });
    expect(statuses(buildHistory([m], [entry('2027-01-09')], {}, now))).toEqual([
      ['2027-01-10', 'pending'],
      ['2027-01-09', 'taken'],
      ['2027-01-08', 'missing'],
    ]);
  });
  it('non segna come mancata la dose di un orario precedente alla creazione', () => {
    const m = med({ createdAt: new Date(2027, 0, 10, 9, 0).toISOString() });
    expect(buildHistory([m], [], {}, now)).toEqual([]);
  });
  it('per i farmaci senza data di creazione non inventa giorni passati e considera le spunte già salvate', () => {
    expect(statuses(buildHistory([med()], [], { m1: '2027-01-10T08:00' }, now))).toEqual([['2027-01-10', 'taken']]);
    expect(statuses(buildHistory([med()], [], {}, now))).toEqual([['2027-01-10', 'missing']]);
  });
  it('le assunzioni di un farmaco eliminato restano visibili', () => {
    expect(statuses(buildHistory([], [entry('2027-01-09')], {}, now))).toEqual([['2027-01-09', 'taken']]);
  });
  it('conserva solo gli ultimi giorni previsti', () => {
    expect(HISTORY_KEEP_DAYS).toBe(90);
    expect(pruneHistory([entry('2026-01-01'), entry('2027-01-09')], now).map((e) => e.day)).toEqual(['2027-01-09']);
  });
});
