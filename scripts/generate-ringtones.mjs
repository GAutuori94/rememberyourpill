// Genera 4 allarmi WAV (16-bit mono, 44,1 kHz) sintetizzati: nessun asset di terze parti.
// Pensati per farsi sentire: frequenze tra 1 e 3 kHz (dove gli altoparlanti dei telefoni rendono di più),
// onde ricche di armoniche, picco vicino al fondo scala e limitatore dolce per aumentare il volume percepito.
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 44100;
const PEAK = 0.95;
const TAU = Math.PI * 2;

const square = (ph) => (ph % 1 < 0.5 ? 1 : -1);
const triangle = (ph) => 1 - 4 * Math.abs((ph % 1) - 0.5);

const silence = (dur) => new Float32Array(Math.round(RATE * dur));

/** Nota con frequenza costante o variabile nel tempo (f(t) in Hz) e piccole rampe per evitare click. */
function note(freq, dur, shape) {
  const n = Math.round(RATE * dur);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const f = typeof freq === 'function' ? freq(t / dur) : freq;
    phase += f / RATE;
    const env = Math.min(1, i / (0.003 * RATE), (n - i) / (0.008 * RATE));
    out[i] = shape(phase) * env;
  }
  return out;
}

/** Campana: somma di parziali inarmonici con decadimenti diversi. */
function bell(freq, dur) {
  const parts = [[1, 1, 0.9], [2.76, 0.65, 0.6], [5.4, 0.45, 0.4], [8.93, 0.3, 0.25]];
  const n = Math.round(RATE * dur);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    let v = 0;
    for (const [ratio, amp, decay] of parts) v += amp * Math.exp(-t / decay) * Math.sin(TAU * freq * ratio * t);
    out[i] = v * Math.min(1, i / (0.002 * RATE));
  }
  return out;
}

const concat = (parts) => {
  const out = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};

function mixAt(total, parts) {
  const out = new Float32Array(Math.round(RATE * total));
  for (const [offset, buf] of parts) {
    const start = Math.round(RATE * offset);
    for (let i = 0; i < buf.length && start + i < out.length; i++) out[start + i] += buf[i];
  }
  return out;
}

const repeat = (n, make) => concat(Array.from({ length: n }, make));

const sounds = {
  // Sveglia digitale: quattro bip acuti ravvicinati, pausa, ripetuti.
  classic: repeat(5, () => concat([repeat(4, () => concat([note(2800, 0.085, square), silence(0.075)])), silence(0.35)])),
  // Campana: rintocchi luminosi che si sovrappongono.
  chime: mixAt(
    5.8,
    Array.from({ length: 6 }, (_, i) => [i * 0.8, bell(1318, 1.0)]),
  ),
  // Sirena a due toni.
  pulse: repeat(11, () => concat([note(1000, 0.22, square), note(1500, 0.22, square)])),
  // Sirena in salita, a onda triangolare: più rotonda ma ugualmente forte.
  soft: repeat(5, () => concat([note((x) => 500 + 1200 * x, 0.9, triangle), silence(0.1)])),
};

function toWav(samples, drive = 1.8) {
  // Limitatore dolce (tanh) per alzare il volume medio, poi normalizzazione del picco.
  const limited = Float32Array.from(samples, (x) => Math.tanh(drive * x));
  const peak = limited.reduce((m, x) => Math.max(m, Math.abs(x)), 0) || 1;
  const data = Buffer.alloc(limited.length * 2);
  limited.forEach((x, i) => data.writeInt16LE(Math.round((x / peak) * PEAK * 32767), i * 2));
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
// "Morbida" resta la più rotonda: limitatore più leggero, ma sempre a picco pieno.
const drives = { soft: 1.0 };
for (const [name, samples] of Object.entries(sounds)) writeFileSync(`assets/sounds/${name}.wav`, toWav(samples, drives[name]));
console.log('Allarmi generati in assets/sounds');
