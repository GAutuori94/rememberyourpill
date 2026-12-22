import { Platform } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { DateField, TimeField } from '../src/components/ui';

jest.mock('@react-native-community/datetimepicker', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: () => <Text>picker-inline</Text>,
    DateTimePickerAndroid: { open: jest.fn() },
  };
});

const open = DateTimePickerAndroid.open as jest.Mock;

beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.restoreAllMocks());

describe('TimeField / DateField su Android', () => {
  beforeEach(() => jest.replaceProperty(Platform, 'OS', 'android'));

  it('il dialog orario si apre una volta sola: i ridisegni del genitore non lo riaprono né lo azzerano', async () => {
    await render(<TimeField value="08:00" onChange={() => undefined} />);
    await fireEvent.press(screen.getByLabelText('Orario 08:00, tocca per cambiare'));
    await screen.rerender(<TimeField value="08:00" onChange={() => undefined} />);
    await screen.rerender(<TimeField value="08:00" onChange={() => undefined} />);
    expect(open).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('picker-inline')).toBeNull();
    const { value, mode } = open.mock.calls[0][0];
    expect([mode, value.getHours(), value.getMinutes()]).toEqual(['time', 8, 0]);
  });

  it("confermando l'orario aggiorna il valore, annullando no", async () => {
    const onChange = jest.fn();
    await render(<TimeField value="08:00" onChange={onChange} />);
    await fireEvent.press(screen.getByLabelText('Orario 08:00, tocca per cambiare'));
    const handler = open.mock.calls[0][0].onChange;
    handler({ type: 'dismissed' }, new Date(2027, 0, 1, 9, 5));
    expect(onChange).not.toHaveBeenCalled();
    handler({ type: 'set' }, new Date(2027, 0, 1, 9, 5));
    expect(onChange).toHaveBeenCalledWith('09:05');
  });

  it('il dialog data si apre una volta sola e restituisce la data scelta', async () => {
    const onChange = jest.fn();
    await render(<DateField value="2027-01-10" onChange={onChange} />);
    await fireEvent.press(screen.getByLabelText(/tocca per cambiare/));
    await screen.rerender(<DateField value="2027-01-10" onChange={onChange} />);
    expect(open).toHaveBeenCalledTimes(1);
    open.mock.calls[0][0].onChange({ type: 'set' }, new Date(2027, 2, 5));
    expect(onChange).toHaveBeenCalledWith('2027-03-05');
  });
});

describe('TimeField su iOS', () => {
  beforeEach(() => jest.replaceProperty(Platform, 'OS', 'ios'));

  it('mostra e nasconde il selettore in linea senza usare il dialog Android', async () => {
    await render(<TimeField value="08:00" onChange={() => undefined} />);
    const field = screen.getByLabelText('Orario 08:00, tocca per cambiare');
    await fireEvent.press(field);
    expect(screen.getByText('picker-inline')).toBeTruthy();
    await fireEvent.press(field);
    expect(screen.queryByText('picker-inline')).toBeNull();
    expect(open).not.toHaveBeenCalled();
  });
});
