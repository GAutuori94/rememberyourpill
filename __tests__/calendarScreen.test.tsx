import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { CalendarScreen } from '../src/screens/CalendarScreen';
import * as storage from '../src/services/storage';
import * as notif from '../src/services/notifications';
import type { Appointment } from '../src/domain/types';

const today = (() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();

jest.mock('react-native-calendars', () => ({ Calendar: () => null, LocaleConfig: { locales: {}, defaultLocale: '' } }));
jest.mock('../src/services/storage', () => ({
  loadAppointments: jest.fn(),
  saveAppointments: jest.fn(async () => undefined),
  newId: jest.fn(() => 'new-id'),
}));
jest.mock('../src/services/notifications', () => ({
  scheduleAppointment: jest.fn(async () => ['n-new']),
  cancelNotifications: jest.fn(async () => undefined),
}));

const appt: Appointment = {
  id: 'a1', doctorType: 'Cardiologo', date: today, time: '10:00', labelName: 'Controllo',
  labelColor: '#1565C0', reminderMinutes: 60, repeat: 'none', notificationIds: ['n-old'],
};

beforeEach(() => {
  jest.clearAllMocks();
  (storage.loadAppointments as jest.Mock).mockResolvedValue([appt]);
});

describe('CalendarScreen modifica/duplica', () => {
  it('Modifica precompila e sostituisce l\'appuntamento riprogrammando il promemoria', async () => {
    await render(<CalendarScreen />);
    await fireEvent.press(await screen.findByLabelText('Modifica appuntamento Cardiologo'));
    expect(screen.getByLabelText('Tipo di medico').props.value).toBe('Cardiologo');
    await fireEvent.changeText(screen.getByLabelText('Tipo di medico'), 'Dermatologo');
    await fireEvent.press(screen.getByText('Salva'));
    await waitFor(() => expect(storage.saveAppointments).toHaveBeenCalled());
    const saved = (storage.saveAppointments as jest.Mock).mock.calls[0][0] as Appointment[];
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ id: 'a1', doctorType: 'Dermatologo', labelColor: '#1565C0', notificationIds: ['n-new'] });
    expect(notif.cancelNotifications).toHaveBeenCalledWith(['n-old']);
  });

  it('Duplica aggiunge una copia con nuovo id senza toccare la notifica originale', async () => {
    await render(<CalendarScreen />);
    await fireEvent.press(await screen.findByLabelText('Duplica appuntamento Cardiologo'));
    await fireEvent.press(screen.getByText('Salva'));
    await waitFor(() => expect(storage.saveAppointments).toHaveBeenCalled());
    const saved = (storage.saveAppointments as jest.Mock).mock.calls[0][0] as Appointment[];
    expect(saved.map((a) => a.id).sort()).toEqual(['a1', 'new-id']);
    expect(notif.cancelNotifications).not.toHaveBeenCalled();
  });

  it('si può impostare la ripetizione settimanale e la serie compare nei giorni successivi', async () => {
    await render(<CalendarScreen />);
    await fireEvent.press(await screen.findByLabelText('Modifica appuntamento Cardiologo'));
    await fireEvent.press(screen.getByText('Ogni settimana'));
    await fireEvent.press(screen.getByText('Salva'));
    await waitFor(() => expect(storage.saveAppointments).toHaveBeenCalled());
    const saved = (storage.saveAppointments as jest.Mock).mock.calls[0][0] as Appointment[];
    expect(saved[0].repeat).toBe('weekly');
    expect(notif.scheduleAppointment).toHaveBeenCalledWith(expect.objectContaining({ repeat: 'weekly' }));
    expect(await screen.findByText('Si ripete ogni settimana')).toBeTruthy();
  });
});
