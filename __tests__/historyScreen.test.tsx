import { render, screen } from '@testing-library/react-native';
import { HistoryScreen } from '../src/screens/HistoryScreen';
import * as storage from '../src/services/storage';

jest.mock('../src/services/storage', () => ({
  loadMedicines: jest.fn(async () => []),
  loadHistory: jest.fn(async () => []),
  loadAcks: jest.fn(async () => ({})),
}));

describe('HistoryScreen', () => {
  it('senza dati lo dice', async () => {
    await render(<HistoryScreen />);
    expect(await screen.findByText('Ancora nessuna dose da mostrare.')).toBeTruthy();
  });
  it('mostra le dosi segnate come assunte', async () => {
    const today = new Date();
    const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    (storage.loadHistory as jest.Mock).mockResolvedValue([
      { medicineId: 'm1', name: 'Litio', day, time: '08:00', takenAt: day, units: 0 },
    ]);
    await render(<HistoryScreen />);
    expect(await screen.findByText('08:00 · Litio — ✓ Assunta')).toBeTruthy();
  });
});
