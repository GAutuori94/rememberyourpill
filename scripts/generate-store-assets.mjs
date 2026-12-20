// Genera i materiali grafici per la scheda Play Store in store/: icona 512×512 e immagine in evidenza 1024×500.
import sharp from 'sharp';

const TEAL_DARK = '#1B5C53';
const MINT = '#DDF0EC';
const WHITE = '#FFFFFF';

const pillShape = (primary, secondary, outline, stroke) => `
    <clipPath id="c"><rect x="-290" y="-125" width="580" height="250" rx="125"/></clipPath>
    <g clip-path="url(#c)">
      <rect x="-290" y="-125" width="290" height="250" fill="${primary}"/>
      <rect x="0" y="-125" width="290" height="250" fill="${secondary}"/>
    </g>
    <rect x="-290" y="-125" width="580" height="250" rx="125" fill="none" stroke="${outline}" stroke-width="${stroke}"/>`;

const gradient = (w, h) =>
  `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2E8F82"/><stop offset="1" stop-color="${TEAL_DARK}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/>`;

const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${gradient(1024, 1024)}
  <g transform="translate(512 512) rotate(-45)">${pillShape(WHITE, MINT, TEAL_DARK, 14)}</g></svg>`;

const feature = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500">${gradient(1024, 500)}
  <g transform="translate(230 250) rotate(-45) scale(0.58)">${pillShape(WHITE, MINT, TEAL_DARK, 14)}</g>
  <text x="440" y="240" font-family="Segoe UI, Arial, sans-serif" font-size="54" font-weight="700" fill="${WHITE}">RememberYourPill</text>
  <text x="442" y="292" font-family="Segoe UI, Arial, sans-serif" font-size="26" fill="${MINT}">Promemoria per farmaci e visite mediche</text>
</svg>`;

await sharp(Buffer.from(icon)).resize(512, 512).png().toFile('store/icon-512.png');
// L'immagine in evidenza non deve avere canale alpha.
await sharp(Buffer.from(feature)).flatten({ background: TEAL_DARK }).removeAlpha().png().toFile('store/feature-graphic-1024x500.png');
console.log('Materiali store generati in store/');
