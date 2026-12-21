import { isValidDate, isValidTime, parseTime, validateAppointment, validateMedicine } from '../src/domain/validation';

describe('validation', () => {
  it.each(['00:00', '08:05', '23:59'])('accetta orario %s', (t) => expect(isValidTime(t)).toBe(true));
  it.each(['24:00', '8:05', '12:60', '', 'ab:cd'])('rifiuta orario %s', (t) => expect(isValidTime(t)).toBe(false));
  it('parseTime estrae ora e minuti e lancia se invalido', () => {
    expect(parseTime('07:30')).toEqual({ hour: 7, minute: 30 });
    expect(() => parseTime('7:3')).toThrow();
  });
  it('valida le date inclusi bisestili', () => {
    expect(isValidDate('2028-02-29')).toBe(true);
    expect(isValidDate('2027-02-29')).toBe(false);
    expect(isValidDate('2027-13-01')).toBe(false);
    expect(isValidDate('27-01-01')).toBe(false);
  });
  it('validateMedicine segnala nome vuoto, orario e suoneria errati', () => {
    expect(validateMedicine({ name: 'Tachipirina', time: '08:00', ringtone: 'chime' })).toEqual([]);
    const errs = validateMedicine({ name: '  ', time: '99:00', ringtone: 'nope' as never });
    expect(errs).toHaveLength(3);
  });
  it('validateMedicine limita la lunghezza', () => {
    expect(validateMedicine({ name: 'x'.repeat(81), time: '08:00', ringtone: 'soft' })).toHaveLength(1);
  });
  it('validateAppointment controlla colore, data e tipo medico', () => {
    const ok = { doctorType: 'Cardiologo', date: '2027-01-10', time: '10:30', labelName: '', labelColor: '#1565C0', reminderMinutes: 60, repeat: 'none' as const };
    expect(validateAppointment(ok)).toEqual([]);
    expect(validateAppointment({ ...ok, labelColor: 'blue' })).toHaveLength(1);
    expect(validateAppointment({ ...ok, doctorType: '', date: '2027-02-30' })).toHaveLength(2);
    expect(validateAppointment({ ...ok, reminderMinutes: 7 })).toHaveLength(1);
    expect(validateAppointment({ ...ok, reminderMinutes: -1 })).toEqual([]);
  });
});
