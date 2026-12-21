import { REMINDER_AT_TIME, nthOccurrence, occurrencesInRange, occursOn, upcomingReminders } from '../src/domain/recurrence';
import { appointmentsOn, buildMarkedDates, normalizeAppointment } from '../src/domain/calendar';
import { validateAppointment } from '../src/domain/validation';
import type { Appointment } from '../src/domain/types';

const mk = (over: Partial<Appointment>): Appointment => ({
  id: 'a', doctorType: 'Medico', date: '2027-01-31', time: '10:00', labelName: '', labelColor: '#1565C0',
  reminderMinutes: 60, repeat: 'none', notificationIds: [], ...over,
});

describe('nthOccurrence', () => {
  it('giornaliero e settimanale attraversano mesi e anni', () => {
    expect(nthOccurrence('2026-12-30', 'daily', 3)).toBe('2027-01-02');
    expect(nthOccurrence('2026-12-30', 'weekly', 1)).toBe('2027-01-06');
  });
  it('mensile usa l\'ultimo giorno se il mese è più corto e non deriva', () => {
    expect(nthOccurrence('2027-01-31', 'monthly', 1)).toBe('2027-02-28');
    expect(nthOccurrence('2027-01-31', 'monthly', 2)).toBe('2027-03-31');
    expect(nthOccurrence('2027-01-31', 'monthly', 3)).toBe('2027-04-30');
    expect(nthOccurrence('2027-11-15', 'monthly', 3)).toBe('2028-02-15');
  });
  it('annuale gestisce il 29 febbraio', () => {
    expect(nthOccurrence('2028-02-29', 'yearly', 1)).toBe('2029-02-28');
    expect(nthOccurrence('2028-02-29', 'yearly', 4)).toBe('2032-02-29');
  });
  it('non ripetuto accetta solo n=0', () => {
    expect(nthOccurrence('2027-01-01', 'none', 0)).toBe('2027-01-01');
    expect(() => nthOccurrence('2027-01-01', 'none', 1)).toThrow();
  });
});

describe('occurrencesInRange / occursOn', () => {
  it('non ripetuto: solo la data se nell\'intervallo', () => {
    expect(occurrencesInRange({ date: '2027-02-10', repeat: 'none' }, '2027-02-01', '2027-02-28')).toEqual(['2027-02-10']);
    expect(occurrencesInRange({ date: '2027-03-10', repeat: 'none' }, '2027-02-01', '2027-02-28')).toEqual([]);
  });
  it('settimanale non produce occorrenze prima della data iniziale', () => {
    const r = occurrencesInRange({ date: '2027-02-10', repeat: 'weekly' }, '2027-02-01', '2027-02-28');
    expect(r).toEqual(['2027-02-10', '2027-02-17', '2027-02-24']);
  });
  it('giornaliero molto tempo dopo l\'inizio calcola solo la finestra richiesta', () => {
    const r = occurrencesInRange({ date: '2020-01-01', repeat: 'daily' }, '2027-03-01', '2027-03-03');
    expect(r).toEqual(['2027-03-01', '2027-03-02', '2027-03-03']);
  });
  it('mensile e annuale in intervalli lontani', () => {
    expect(occursOn({ date: '2020-05-20', repeat: 'monthly' }, '2027-08-20')).toBe(true);
    expect(occursOn({ date: '2020-05-20', repeat: 'monthly' }, '2027-08-21')).toBe(false);
    expect(occursOn({ date: '2020-05-20', repeat: 'yearly' }, '2031-05-20')).toBe(true);
    expect(occursOn({ date: '2020-05-20', repeat: 'yearly' }, '2031-06-20')).toBe(false);
  });
  it('una serie non cade prima della data iniziale', () => {
    expect(occursOn({ date: '2027-05-20', repeat: 'yearly' }, '2026-05-20')).toBe(false);
  });
});

describe('integrazione calendario', () => {
  it('appointmentsOn include le occorrenze delle serie', () => {
    const list = [mk({ id: 's', date: '2027-01-04', repeat: 'weekly' }), mk({ id: 'x', date: '2027-01-11', time: '08:00' })];
    expect(appointmentsOn(list, '2027-01-11').map((a) => a.id)).toEqual(['x', 's']);
    expect(appointmentsOn(list, '2027-01-12')).toEqual([]);
  });
  it('buildMarkedDates marca ogni occorrenza visibile', () => {
    const m = buildMarkedDates([mk({ date: '2027-01-04', repeat: 'weekly' })], '2027-01-01', '2027-01-01', '2027-01-31');
    expect(Object.keys(m).filter((d) => m[d].dots.length).sort()).toEqual(['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25']);
  });
  it('normalizeAppointment completa i dati salvati dalle versioni precedenti', () => {
    const n = normalizeAppointment({ id: 'old', doctorType: 'Dentista', date: '2027-01-01', time: '09:00', labelName: '', labelColor: '#000000' } as never);
    expect(n).toMatchObject({ repeat: 'none', reminderMinutes: 0, notificationIds: [] });
  });
  it('validateAppointment rifiuta una ripetizione sconosciuta', () => {
    expect(validateAppointment({ ...mk({}), repeat: 'hourly' as never })).toEqual(['Ripetizione non valida']);
  });
});

describe('upcomingReminders', () => {
  it("con REMINDER_AT_TIME il promemoria è all'orario esatto (e nel passato non c'è)", () => {
    const at = upcomingReminders({ date: '2027-01-11', time: '10:00', repeat: 'none', reminderMinutes: REMINDER_AT_TIME }, now);
    expect(at).toEqual([new Date(2027, 0, 11, 10, 0, 0)]);
    expect(upcomingReminders({ date: '2027-01-09', time: '10:00', repeat: 'none', reminderMinutes: REMINDER_AT_TIME }, now)).toEqual([]);
  });
  it("con REMINDER_AT_TIME le serie ripetute pianificano all'orario di ogni occorrenza", () => {
    const r = upcomingReminders({ date: '2027-01-05', time: '10:00', repeat: 'weekly', reminderMinutes: REMINDER_AT_TIME }, now);
    expect(r.every((d) => d.getHours() === 10 && d.getMinutes() === 0)).toBe(true);
    expect(r.length).toBeGreaterThan(0);
  });
  const now = new Date(2027, 0, 10, 12, 0, 0); // 10 gen 2027 12:00
  it('non ripetuto nel passato: nessuno; nel futuro: uno', () => {
    expect(upcomingReminders({ date: '2027-01-09', time: '10:00', repeat: 'none', reminderMinutes: 60 }, now)).toEqual([]);
    expect(upcomingReminders({ date: '2027-01-11', time: '10:00', repeat: 'none', reminderMinutes: 60 }, now)).toHaveLength(1);
  });
  it('promemoria disattivato: nessuno', () => {
    expect(upcomingReminders({ date: '2027-01-11', time: '10:00', repeat: 'daily', reminderMinutes: 0 }, now)).toEqual([]);
  });
  it('giornaliero: finestra di 14 occorrenze, la prima è la prossima futura', () => {
    const r = upcomingReminders({ date: '2026-01-01', time: '10:00', repeat: 'daily', reminderMinutes: 60 }, now);
    expect(r).toHaveLength(14);
    expect([r[0].getDate(), r[0].getHours()]).toEqual([11, 9]);
    expect(r[13].getDate()).toBe(24);
  });
  it('settimanale con anticipo di un giorno non perde l\'occorrenza vicina', () => {
    // occorrenza martedì 12 gen 10:00, promemoria lunedì 11 gen 10:00 (futuro rispetto a now)
    const r = upcomingReminders({ date: '2027-01-05', time: '10:00', repeat: 'weekly', reminderMinutes: 1440 }, now);
    expect(r[0].getDate()).toBe(11);
    expect(r).toHaveLength(8);
  });
  it('serie che inizia nel futuro parte dalla prima occorrenza', () => {
    const r = upcomingReminders({ date: '2027-03-01', time: '10:00', repeat: 'monthly', reminderMinutes: 60 }, now);
    expect([r[0].getMonth(), r[0].getDate()]).toEqual([2, 1]);
    expect(r).toHaveLength(6);
  });
});
