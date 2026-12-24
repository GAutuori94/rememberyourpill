import { Alert, Linking } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { MedicinesScreen } from '../src/screens/MedicinesScreen';
import * as storage from '../src/services/storage';
import * as notif from '../src/services/notifications';
import * as alarm from '../src/services/alarm';
import { loadCatalog } from '../src/services/catalog';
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
  getNotificationDiagnostics: jest.fn(async () => ({ granted: true, pending: 3, exactAlarms: null })),
  silenceFollowUps: jest.fn(async () => undefined),
  requestExactAlarms: jest.fn(async () => true),
}));
jest.mock('../src/services/alarm', () => ({
  armFollowUps: jest.fn(async () => ['f-new']),
  armAlarm: jest.fn(async () => ['n-new']),
  loadTaken: jest.fn(async () => ({})),
  setTaken: jest.fn(async () => undefined),
}));
jest.mock('../src/services/catalog', () => ({
  loadCatalog: jest.fn(async () => ({ catalog: { generatedAt: '2027-01-01', source: 't', items: [] } })),
}));
jest.mock('../src/services/sound', () => ({ previewRingtone: jest.fn() }));

const med: Medicine = {
  id: 'm1', name: 'Tachipirina', source: 'manual', dosage: '1 cpr', time: '08:00', ringtone: 'chime', notificationIds: ['n-old'], followUpIds: ['f-old'],
};

beforeEach(() => {
  jest.clearAllMocks();
  (storage.loadMedicines as jest.Mock).mockResolvedValue([med]);
});

describe('MedicinesScreen stato notifiche', () => {
  it('non mostra più la riga di stato delle notifiche né il pulsante di prova', async () => {
    await render(<MedicinesScreen />);
    await screen.findByText('Aggiungi farmaco');
    expect(screen.queryByLabelText('Stato notifiche')).toBeNull();
    expect(screen.queryByText(/pianificate/)).toBeNull();
    expect(screen.queryByText('Prova (10 s)')).toBeNull();
  });
});

describe('MedicinesScreen flag assunta', () => {
  it('la casella parte non spuntata, si spunta subito e segna il farmaco come assunta', async () => {
    await render(<MedicinesScreen />);
    const box = await screen.findByLabelText('Assunta: Tachipirina');
    expect(box.props.accessibilityState.checked).toBe(false);
    // Dopo il salvataggio lo stato riletto dal servizio è "assunta" (come farebbe il servizio reale).
    (alarm.setTaken as jest.Mock).mockImplementationOnce(async () => {
      (alarm.loadTaken as jest.Mock).mockResolvedValue({ m1: true });
    });
    await fireEvent.press(box);
    expect(screen.getByLabelText('Assunta: Tachipirina').props.accessibilityState.checked).toBe(true);
    await waitFor(() => expect(alarm.setTaken).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }), true));
  });
  it('se il farmaco risulta già assunta la casella è spuntata e un nuovo tocco la toglie', async () => {
    (alarm.loadTaken as jest.Mock).mockResolvedValue({ m1: true });
    await render(<MedicinesScreen />);
    const box = await screen.findByLabelText('Assunta: Tachipirina');
    await waitFor(() => expect(screen.getByLabelText('Assunta: Tachipirina').props.accessibilityState.checked).toBe(true));
    await fireEvent.press(box);
    await waitFor(() => expect(alarm.setTaken).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }), false));
  });
  it('se setTaken fallisce mostra l\'errore', async () => {
    (alarm.setTaken as jest.Mock).mockRejectedValueOnce(new Error('boom'));
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<MedicinesScreen />);
    await fireEvent.press(await screen.findByLabelText('Assunta: Tachipirina'));
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Errore', 'boom'));
  });
});

describe('MedicinesScreen orari esatti', () => {
  it('se gli orari esatti non sono consentiti avvisa e permette di richiederli', async () => {
    (notif.getNotificationDiagnostics as jest.Mock).mockResolvedValue({ granted: true, pending: 0, exactAlarms: false });
    await render(<MedicinesScreen />);
    expect(await screen.findByText(/Orari esatti non consentiti/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Consenti orari esatti'));
    await waitFor(() => expect(notif.requestExactAlarms).toHaveBeenCalled());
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
    expect(saved[0]).toMatchObject({ id: 'm1', dosage: '2 cpr', ringtone: 'chime', notificationIds: ['n-new'], followUpIds: ['f-new'] });
    expect(notif.cancelNotifications).toHaveBeenCalledWith(['n-old', 'f-old']);
    // L'allarme principale passa da armAlarm, che salta il giorno già segnato come assunto.
    expect(alarm.armAlarm).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }));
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
    expect(notif.cancelNotifications).toHaveBeenCalledWith(['n-new', 'f-new']);
  });

  it('un nuovo farmaco parte con il form vuoto dopo una modifica annullata', async () => {
    await render(<MedicinesScreen />);
    await fireEvent.press(await screen.findByLabelText('Modifica Tachipirina'));
    await fireEvent.press(screen.getByText('Annulla'));
    await fireEvent.press(screen.getByText('Aggiungi farmaco'));
    expect(screen.getByLabelText('Nome farmaco').props.value).toBe('');
  });
});

describe('MedicinesScreen catalogo non caricabile', () => {
  it('se il catalogo non si carica mostra l\'errore invece di un\'eccezione non gestita', async () => {
    (loadCatalog as jest.Mock).mockRejectedValueOnce(new Error('Catalogo farmaci non valido'));
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<MedicinesScreen />);
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Elenco farmaci non disponibile', 'Catalogo farmaci non valido'));
    expect(screen.getByText('Aggiungi farmaco')).toBeTruthy(); // l'app resta utilizzabile (inserimento manuale)
  });
});

describe('MedicinesScreen avvertenza', () => {
  it('mostra l\'avvertenza medica e la fonte dei dati AIFA', async () => {
    await render(<MedicinesScreen />);
    expect(await screen.findByLabelText('Avvertenza medica')).toBeTruthy();
    expect(screen.getByText(/non un dispositivo medico/)).toBeTruthy();
    expect(screen.getByText(/AIFA \(dati aperti, CC BY 4\.0\)/)).toBeTruthy();
  });
});

describe('MedicinesScreen form nuovo farmaco', () => {
  it('il campo nome ha un esempio come gli altri campi', async () => {
    await render(<MedicinesScreen />);
    await fireEvent.press(await screen.findByText('Aggiungi farmaco'));
    expect(screen.getByLabelText('Nome farmaco').props.placeholder).toBe('es. Paracetamolo');
  });
});

describe('MedicinesScreen informativa sulla privacy', () => {
  it('il link in fondo alla lista apre l\'informativa dentro l\'app', async () => {
    await render(<MedicinesScreen />);
    await fireEvent.press(await screen.findByLabelText('Apri l’informativa sulla privacy'));
    expect(await screen.findByText('RememberYourPill – Informativa sulla privacy')).toBeTruthy();
    expect(screen.getByText('In sintesi')).toBeTruthy();
    await fireEvent.press(screen.getByText('Chiudi'));
    await waitFor(() => expect(screen.queryByText('In sintesi')).toBeNull());
  });
  it('dall\'informativa si apre la versione online; se fallisce mostra l\'errore', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('nessun browser'));
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<MedicinesScreen />);
    await fireEvent.press(await screen.findByLabelText('Apri l’informativa sulla privacy'));
    await fireEvent.press(await screen.findByText('Apri la versione online'));
    expect(open).toHaveBeenCalledWith('https://gautuori94.github.io/rememberyourpill/');
    await fireEvent.press(screen.getByText('Apri la versione online'));
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Impossibile aprire il link', 'nessun browser'));
  });
});

describe('MedicinesScreen scorta', () => {
  it('avvisa sulla scheda quando la scorta è quasi finita', async () => {
    (storage.loadMedicines as jest.Mock).mockResolvedValue([{ ...med, stock: 3 }]);
    await render(<MedicinesScreen />);
    expect(await screen.findByText(/Scorta in esaurimento: 3 rimaste/)).toBeTruthy();
  });
  it('salva scorta e quantità per dose inserite, accettando la virgola', async () => {
    await render(<MedicinesScreen />);
    await fireEvent.press(await screen.findByLabelText('Modifica Tachipirina'));
    await fireEvent.changeText(screen.getByLabelText('Compresse rimaste'), '30');
    await fireEvent.changeText(screen.getByLabelText('Compresse per dose'), '0,5');
    await fireEvent.press(screen.getByText('Salva'));
    await waitFor(() => expect(storage.saveMedicines).toHaveBeenCalled());
    expect((storage.saveMedicines as jest.Mock).mock.calls[0][0][0]).toMatchObject({ stock: 30, perDose: 0.5 });
  });
});
