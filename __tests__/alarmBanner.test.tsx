import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AlarmBanner } from '../src/components/AlarmBanner';
import * as alarm from '../src/services/alarm';
import * as sound from '../src/services/sound';
import * as notif from '../src/services/notifications';
import type { Medicine } from '../src/domain/types';

jest.mock('../src/services/alarm', () => ({ findActiveAlarms: jest.fn(), setTaken: jest.fn(async () => undefined) }));
jest.mock('../src/services/notifications', () => ({ dismissPresentedFor: jest.fn(async () => undefined) }));
jest.mock('../src/services/sound', () => ({ startRingtoneLoop: jest.fn(), stopRingtoneLoop: jest.fn() }));

const med: Medicine = { id: 'm1', name: 'Tachipirina', source: 'manual', time: '08:00', ringtone: 'pulse', dosage: '1 cpr', notificationIds: [], followUpIds: [] };

beforeEach(() => jest.clearAllMocks());

describe('AlarmBanner', () => {
  it('non mostra nulla né suona se nessun allarme è attivo', async () => {
    (alarm.findActiveAlarms as jest.Mock).mockResolvedValue([]);
    await render(<AlarmBanner />);
    await waitFor(() => expect(alarm.findActiveAlarms).toHaveBeenCalled());
    expect(screen.queryByText('Assunta')).toBeNull();
    expect(sound.startRingtoneLoop).not.toHaveBeenCalled();
  });
  it('mostra il farmaco, suona in loop e Assunta ferma l\'allarme', async () => {
    (alarm.findActiveAlarms as jest.Mock).mockResolvedValueOnce([med]).mockResolvedValue([]);
    await render(<AlarmBanner />);
    expect(await screen.findByText(/È ora di Tachipirina \(08:00\) – 1 cpr/)).toBeTruthy();
    expect(sound.startRingtoneLoop).toHaveBeenCalledWith('pulse');
    await fireEvent.press(screen.getByLabelText('Segna Tachipirina come assunta'));
    await waitFor(() => expect(alarm.setTaken).toHaveBeenCalledWith(med, true));
    await waitFor(() => expect(screen.queryByText('Assunta')).toBeNull());
    expect(sound.stopRingtoneLoop).toHaveBeenCalled();
  });
  it('Assunta ferma subito suono e banner, senza aspettare la fine della pulizia delle notifiche', async () => {
    let finish: () => void = () => undefined;
    (alarm.setTaken as jest.Mock).mockReturnValueOnce(new Promise<void>((r) => (finish = r)));
    (alarm.findActiveAlarms as jest.Mock).mockResolvedValue([med]); // il polling la riproporrebbe ancora
    await render(<AlarmBanner />);
    await fireEvent.press(await screen.findByLabelText('Segna Tachipirina come assunta'));
    expect(screen.queryByText('Assunta')).toBeNull();
    expect(sound.stopRingtoneLoop).toHaveBeenCalled();
    finish();
    await waitFor(() => expect(alarm.setTaken).toHaveBeenCalledTimes(1));
  });
  it('se Assunta fallisce mostra l\'errore e il banner torna', async () => {
    (alarm.setTaken as jest.Mock).mockRejectedValueOnce(new Error('boom'));
    (alarm.findActiveAlarms as jest.Mock).mockResolvedValue([med]);
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<AlarmBanner />);
    await fireEvent.press(await screen.findByLabelText('Segna Tachipirina come assunta'));
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Errore', 'boom'));
    expect(await screen.findByText('Assunta')).toBeTruthy();
  });
  it('con l\'allarme in primo piano toglie la notifica dal pannello una sola volta (niente doppio audio)', async () => {
    (alarm.findActiveAlarms as jest.Mock).mockResolvedValue([med]);
    await render(<AlarmBanner />);
    await screen.findByText(/È ora di Tachipirina/);
    await waitFor(() => expect(notif.dismissPresentedFor).toHaveBeenCalledWith('m1'));
    expect(notif.dismissPresentedFor).toHaveBeenCalledTimes(1);
  });
});
