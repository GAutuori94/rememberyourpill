import { REMINDER_AT_TIME } from '../src/domain/recurrence';
import { REMINDER_OPTIONS, appointmentsOn, formatDate, reminderDate, buildMarkedDates, sortAppointments } from '../src/domain/calendar';
import type { Appointment } from '../src/domain/types';

const mk = (id: string, date: string, time: string, color = '#1565C0'): Appointment => ({
  id, doctorType: 'Medico', date, time, labelName: '', labelColor: color, reminderMinutes: 60, repeat: 'none', notificationIds: [],
});

describe('calendar', () => {
  it('ordina per data e ora', () => {
    const l = sortAppointments([mk('b', '2027-01-02', '09:00'), mk('a', '2027-01-01', '18:00'), mk('c', '2027-01-01', '08:00')]);
    expect(l.map((a) => a.id)).toEqual(['c', 'a', 'b']);
  });
  it('filtra per giorno', () => {
    expect(appointmentsOn([mk('a', '2027-01-01', '08:00'), mk('b', '2027-01-02', '08:00')], '2027-01-02').map((a) => a.id)).toEqual(['b']);
  });
  it('un pallino per appuntamento col colore dell\'etichetta, max 3', () => {
    const list = [1, 2, 3, 4].map((i) => mk(String(i), '2027-01-01', `0${i}:00`, `#00000${i}`));
    const m = buildMarkedDates(list, '2027-01-05', '2027-01-01', '2027-01-31');
    expect(m['2027-01-01'].dots).toHaveLength(3);
    expect(m['2027-01-01'].dots[0].color).toBe('#000001');
  });
  it('marca il giorno selezionato anche senza appuntamenti', () => {
    expect(buildMarkedDates([], '2027-03-03', '2027-03-01', '2027-03-31')['2027-03-03']).toMatchObject({ selected: true, dots: [] });
  });
});

describe('REMINDER_OPTIONS', () => {
  it("offre \"all'orario dell'appuntamento\" distinta da \"Nessuno\"", () => {
    expect(REMINDER_OPTIONS.find((o) => o.minutes === REMINDER_AT_TIME)?.label).toBe("All'orario dell'appuntamento");
    expect(REMINDER_OPTIONS.find((o) => o.minutes === 0)?.label).toBe('Nessuno');
  });
});

describe('reminderDate', () => {
  it("con REMINDER_AT_TIME coincide con l'orario dell'appuntamento", () => {
    const d = reminderDate('2027-03-10', '09:30', REMINDER_AT_TIME);
    expect([d.getDate(), d.getHours(), d.getMinutes()]).toEqual([10, 9, 30]);
  });
  it('sottrae i minuti di anticipo', () => {
    const d = reminderDate('2027-03-10', '09:30', 60);
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2027, 2, 10, 8, 30]);
  });
  it('attraversa la mezzanotte e il cambio mese', () => {
    const d = reminderDate('2027-03-01', '00:10', 30);
    expect([d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([1, 28, 23, 40]);
  });
  it('un giorno prima', () => {
    expect(reminderDate('2027-03-10', '09:30', 1440).getDate()).toBe(9);
  });
});

describe('formatDate', () => {
  it('mostra la data in formato italiano senza cambiare quello interno', () => {
    expect(formatDate('2026-12-20')).toBe('20/12/2026');
    expect(formatDate('2027-01-05')).toBe('05/01/2027');
  });
});
