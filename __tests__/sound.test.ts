import { previewRingtone, startRingtoneLoop, stopRingtoneLoop } from '../src/services/sound';

const mockPlayers: { loop: boolean; play: jest.Mock; pause: jest.Mock; remove: jest.Mock; calls: string[] }[] = [];
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => {
    const calls: string[] = [];
    const p = {
      loop: false,
      calls,
      play: jest.fn(() => void calls.push('play')),
      pause: jest.fn(() => void calls.push('pause')),
      remove: jest.fn(() => void calls.push('remove')),
    };
    mockPlayers.push(p);
    return p;
  }),
}));

beforeEach(() => {
  mockPlayers.length = 0;
  stopRingtoneLoop();
  mockPlayers.length = 0;
});

describe('sound', () => {
  it('il loop parte con loop attivo', () => {
    startRingtoneLoop('chime');
    expect(mockPlayers[0].loop).toBe(true);
    expect(mockPlayers[0].play).toHaveBeenCalled();
  });
  it('stopRingtoneLoop mette in pausa e disattiva il loop prima di rilasciare il player', () => {
    startRingtoneLoop('chime');
    stopRingtoneLoop();
    expect(mockPlayers[0].loop).toBe(false);
    expect(mockPlayers[0].calls).toEqual(['play', 'pause', 'remove']);
  });
  it('un nuovo loop ferma davvero il precedente', () => {
    startRingtoneLoop('chime');
    startRingtoneLoop('pulse');
    expect(mockPlayers[0].calls).toEqual(['play', 'pause', 'remove']);
    expect(mockPlayers[1].loop).toBe(true);
  });
  it('stop ripetuto o senza loop non fa nulla né lancia', () => {
    expect(() => stopRingtoneLoop()).not.toThrow();
    startRingtoneLoop('soft');
    stopRingtoneLoop();
    stopRingtoneLoop();
    expect(mockPlayers[0].remove).toHaveBeenCalledTimes(1);
  });
  it('l\'anteprima ferma quella precedente con pausa prima di rimuoverla', () => {
    previewRingtone('classic');
    previewRingtone('soft');
    expect(mockPlayers[0].calls).toEqual(['play', 'pause', 'remove']);
  });
});
