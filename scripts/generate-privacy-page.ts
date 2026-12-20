// Uso: node --experimental-strip-types scripts/generate-privacy-page.ts
// Rigenera docs/index.html (pagina pubblica per Play Console) da src/privacyContent.ts.
import { writeFileSync } from 'node:fs';
import { renderPrivacyHtml } from '../src/privacyHtml.ts';

writeFileSync('docs/index.html', renderPrivacyHtml());
console.log('docs/index.html rigenerato da src/privacyContent.ts');
