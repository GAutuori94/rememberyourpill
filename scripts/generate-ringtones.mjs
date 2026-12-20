// Genera 4 suonerie WAV (16-bit mono) sintetizzate: nessun asset di terze parti.
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 22050;
const tones = {
  classic: [[880, 0.25], [0, 0.1], [880, 0.25], [0, 0.1], [880, 0.25], [0, 0.6], [880, 0.25], [0, 0.1], [880, 0.25]],
  chime: [[1047, 0.35], [1319, 0.35], [1568, 0.6]],
  pulse: [[440, 0.12], [0, 0.08], [440, 0.12], [0, 0.08], [440, 0.12], [0, 0.08], [660, 0.3]],
  soft: [[392, 0.5], [523, 0.5], [659, 0.8]],
};

function render(notes) {
  const samples = [];
  for (const [freq, dur] of notes) {
    const n = Math.floor(RATE * dur);
    for (let i = 0; i < n; i++) {
      const env = Math.min(1, i / 400, (n - i) / 800); // fade per evitare click
      samples.push(freq === 0 ? 0 : Math.sin((2 * Math.PI * freq * i) / RATE) * 0.6 * env);
    }
  }
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.round(s * 32767), i * 2));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

mkdirSync('assets/sounds', { recursive: true });
for (const [name, notes] of Object.entries(tones)) writeFileSync(`assets/sounds/${name}.wav`, render(notes));
console.log('Suonerie generate in assets/sounds');
