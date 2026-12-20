import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { MedicinesScreen } from '../src/screens/MedicinesScreen';
import * as storage from '../src/services/storage';
import * as notif from '../src/services/notifications';
import type { Medicine } from '../src/domain/types';

jest.mock('../src/services/storage', () => ({
  loadMedicines: jest.fn(),
  saveMedicines: jest.fn(async () => undefined),
  newId: jest.fn(() => 'new-id'),
}));
jest.mock('../src/services/notifications', () => ({
  setupNotifications: jest.fn(async () => undefined),
  scheduleMedicine: jest.fn(async () => ['n-new']),
  cancelNotifications: jest.fn(async () => undefined),
  getNotificationDiagnostics: jest.fn(async () => ({ granted: true, pending: 3 })),
  sendTestNotification: jest.fn(async () => undefined),
}));
jest.mock('../src/services/catalog', () => ({
  loadCatalog: jest.fn(async () => ({ catalog: { generatedAt: '2027-01-01', source: 't', items: [] } })),
}));
jest.mock('../src/services/sound', () => ({ previewRingtone: jest.fn() }));

const med: Medicine = {
  id: 'm1', name: 'Tachipirina', source: 'manual', dosage: '1 cpr', time: '08:00', ringtone: 'chime', notificationIds: ['n-old'],
};

beforeEach(() => {
  jest.clearAllMocks();
  (storage.loadMedicines as jest.Mock).mockResolvedValue([med]);
});

describe('MedicinesScreen diagnostica notifiche', () => {
  it('mostra permesso e numero di notifiche pianificate e invia la notifica di prova', async () => {
    await render(<MedicinesScreen />);
    expect(await screen.findByText('Notifiche: permesso concesso · 3 pianificate')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Invia una notifica di prova tra 10 secondi'));
    await waitFor(() => expect(notif.sendTestNotification).toHaveBeenCalled());
  });
});

describe('MedicinesScreen modifica/duplica', () => {
  it('Modifica precompila il form, sostituisce il farmaco e annulla la vecchia notifica', async () => {
    await render(<MedicinesScreen />);
    await fireEvent.press(await screen.findByLabelText('Modifica Tachipirina'));
    const dosage = screen.getByLabelText('Dosaggio');
    expect(dosage.props.value).toBe('1 cpr');
    expect(screen.getByLabelText('Nome farmaco').props.value).toBe('Tachipirina');
    await fireEvent.changeText(dosage, '2 cpr');
    await fireEvent.press(screen.getByText('Salva'));
    await waitFor(() => expect(storage.saveMedicines).toHaveBeenCalled());
    const saved = (storage.saveMedicines as jest.Mock).mock.calls[0][0] as Medicine[];
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ id: 'm1', dosage: '2 cpr', ringtone: 'chime', notificationIds: ['n-new'] });
    expect(notif.cancelNotifications).toHaveBeenCalledWith(['n-old']);
  });

  it('Duplica crea una nuova voce e lascia intatta la notifica dell\'originale', async () => {
    await render(<MedicinesScreen />);
    await fireEvent.press(await screen.findByLabelText('Duplica Tachipirina'));
    expect(screen.getByText('Duplica farmaco')).toBeTruthy();
    await fireEvent.press(screen.getByText('Salva'));
    await waitFor(() => expect(storage.saveMedicines).toHaveBeenCalled());
    const saved = (storage.saveMedicines as jest.Mock).mock.calls[0][0] as Medicine[];
    expect(saved.map((m) => m.id).sort()).toEqual(['m1', 'new-id']);
    expect(notif.cancelNotifications).not.toHaveBeenCalled();
  });

  it('se il salvataggio fallisce in modifica, annulla solo la nuova notifica e mantiene la vecchia', async () => {
    (storage.saveMedicines as jest.Mock).mockRejectedValueOnce(new Error('disco pieno'));
    await render(<MedicinesScreen />);
    await fireEvent.press(await screen.findByLabelText('Modifica Tachipirina'));
    await fireEvent.press(screen.getByText('Salva'));
    expect(await screen.findByText('disco pieno')).toBeTruthy();
    expect(notif.cancelNotifications).toHaveBeenCalledTimes(1);
    expect(notif.cancelNotifications).toHaveBeenCalledWith(['n-new']);
  });

  it('un nuovo farmaco parte con il form vuoto dopo una modifica annullata', async () => {
    await render(<MedicinesScreen />);
    await fireEvent.press(await screen.findByLabelText('Modifica Tachipirina'));
    await fireEvent.press(screen.getByText('Annulla'));
    await fireEvent.press(screen.getByText('Aggiungi farmaco'));
    expect(screen.getByLabelText('Nome farmaco').props.value).toBe('');
  });
});
