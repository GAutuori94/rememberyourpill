import { readFileSync } from 'node:fs';
import { RINGTONES } from '../src/domain/ringtones';

function analyze(file: string) {
  const b = readFileSync(`assets/sounds/${file}`);
  const data = b.subarray(44);
  const n = data.length / 2;
  let peak = 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const v = data.readInt16LE(i * 2) / 32768;
    peak = Math.max(peak, Math.abs(v));
    sum += v * v;
  }
  return {
    riff: b.toString('ascii', 0, 4),
    wave: b.toString('ascii', 8, 12),
    format: b.readUInt16LE(20),
    channels: b.readUInt16LE(22),
    rate: b.readUInt32LE(24),
    bits: b.readUInt16LE(34),
    seconds: n / b.readUInt32LE(24),
    peak,
    rms: Math.sqrt(sum / n),
  };
}

describe('allarmi: formato e volume', () => {
  it.each(RINGTONES.map((r) => [r.id, r.file]))('%s è un WAV PCM 16 bit mono a 44,1 kHz', (_id, file) => {
    const a = analyze(file);
    expect([a.riff, a.wave, a.format, a.channels, a.rate, a.bits]).toEqual(['RIFF', 'WAVE', 1, 1, 44100, 16]);
  });
  it.each(RINGTONES.map((r) => [r.id, r.file]))('%s dura da 3 a 12 secondi (iOS accetta al massimo 30)', (_id, file) => {
    const { seconds } = analyze(file);
    expect(seconds).toBeGreaterThanOrEqual(3);
    expect(seconds).toBeLessThanOrEqual(12);
  });
  it.each(RINGTONES.map((r) => [r.id, r.file]))('%s ha picco vicino al fondo scala e volume medio alto', (_id, file) => {
    const { peak, rms } = analyze(file);
    expect(peak).toBeGreaterThanOrEqual(0.9);
    expect(peak).toBeLessThanOrEqual(1);
    // Le suonerie precedenti avevano picco 0,6 e RMS ≤ 0,30: un allarme deve restare chiaramente più forte.
    expect(rms).toBeGreaterThanOrEqual(0.4);
  });
});
