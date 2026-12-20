// Genera icona, splash e favicon (pillola su fondo verde salvia) da SVG: nessun asset di terze parti.
import sharp from 'sharp';

const TEAL = '#24756A';
const TEAL_DARK = '#1B5C53';
const MINT = '#DDF0EC';
const WHITE = '#FFFFFF';

// Pillola capsula inclinata di 45°, metà bianca e metà menta, dentro la safe-zone circolare (≈ 66%).
const pill = (primary, secondary, outline) => `
  <g transform="translate(512 512) rotate(-45)">
    <clipPath id="c"><rect x="-290" y="-125" width="580" height="250" rx="125"/></clipPath>
    <g clip-path="url(#c)">
      <rect x="-290" y="-125" width="290" height="250" fill="${primary}"/>
      <rect x="0" y="-125" width="290" height="250" fill="${secondary}"/>
    </g>
    <rect x="-290" y="-125" width="580" height="250" rx="125" fill="none" stroke="${outline}" stroke-width="14"/>
    <rect x="-210" y="-85" width="190" height="34" rx="17" fill="${WHITE}" opacity="0.35"/>
  </g>`;

const wrap = (body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${bg ?? ''}${body}</svg>`;
const bgGrad = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2E8F82"/><stop offset="1" stop-color="${TEAL_DARK}"/></linearGradient></defs><rect width="1024" height="1024" fill="url(#g)"/>`;

const png = (svg, out, size = 1024) => sharp(Buffer.from(svg)).resize(size, size).png().toFile(out);

await png(wrap(pill(WHITE, MINT, TEAL_DARK), bgGrad), 'assets/icon.png');
await png(wrap(pill(WHITE, MINT, TEAL_DARK)), 'assets/android-icon-foreground.png');
await png(wrap('', bgGrad), 'assets/android-icon-background.png');
await png(wrap(pill('#000000', '#000000', '#000000')), 'assets/android-icon-monochrome.png');
await png(wrap(pill(TEAL, MINT, TEAL_DARK)), 'assets/splash-icon.png');
await png(wrap(pill('#5CC4B5', '#1F3A35', '#5CC4B5')), 'assets/splash-icon-dark.png');
await png(wrap(pill(WHITE, MINT, TEAL_DARK), bgGrad), 'assets/favicon.png', 96);
console.log('Icone generate in assets/');
