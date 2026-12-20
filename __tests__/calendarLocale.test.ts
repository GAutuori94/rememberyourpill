import { LocaleConfig } from 'react-native-calendars';
import '../src/calendarLocale';

describe('calendario in italiano', () => {
  it('imposta l\'italiano come lingua predefinita', () => {
    expect(LocaleConfig.defaultLocale).toBe('it');
  });
  it('ha 12 mesi e 7 giorni con nomi italiani, in tutte le forme', () => {
    const it = LocaleConfig.locales.it;
    expect(it.monthNames).toHaveLength(12);
    expect(it.monthNamesShort).toHaveLength(12);
    expect(it.dayNames).toHaveLength(7);
    expect(it.dayNamesShort).toHaveLength(7);
    expect(it.monthNames[11]).toBe('Dicembre');
    expect(it.dayNamesShort[1]).toBe('Lun');
  });
});
