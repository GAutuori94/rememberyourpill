// Genera 4 candidati per l'immagine in evidenza di Play (1024×500): una schermata intera, centrata su sfondo verde.
import sharp from 'sharp';

const W = 1024;
const H = 500;
const PAD = 28;
const shots = ['01-farmaci', '02-calendario', '03-nuovo-farmaco', '04-nuovo-appuntamento'];

const background = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2E8F82"/><stop offset="1" stop-color="#1B5C53"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/></svg>`,
);

for (const name of shots) {
  const h = H - PAD * 2;
  const meta = await sharp(`store/screenshots/${name}.png`).metadata();
  const w = Math.round((meta.width / meta.height) * h);
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="26" fill="#fff"/></svg>`);
  const shot = await sharp(`store/screenshots/${name}.png`).resize(w, h).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  // Bordo chiaro sottile al posto dell'ombra: stacca la schermata scura dallo sfondo verde.
  const outline = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" rx="25" fill="none" stroke="#DDF0EC" stroke-opacity="0.55" stroke-width="3"/></svg>`,
  );
  const left = Math.round((W - w) / 2);
  await sharp(background)
    .composite([
      { input: shot, left, top: PAD },
      { input: outline, left, top: PAD },
    ])
    .flatten({ background: '#1B5C53' })
    .removeAlpha()
    .png()
    .toFile(`store/feature-candidates/${name}.png`);
}
console.log('Candidati generati in store/feature-candidates/');
