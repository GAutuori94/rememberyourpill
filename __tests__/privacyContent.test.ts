import { readFileSync } from 'node:fs';
import { PRIVACY_CONTACT, PRIVACY_SECTIONS, parseInline } from '../src/privacyContent';
import { renderPrivacyHtml } from '../src/privacyHtml';

describe('contenuto unico dell\'informativa', () => {
  it('parseInline riconosce grassetto e codice e conserva il testo intorno', () => {
    expect(parseInline('a **b** c `d` e')).toEqual([
      { text: 'a ' }, { text: 'b', bold: true }, { text: ' c ' }, { text: 'd', code: true }, { text: ' e' },
    ]);
    expect(parseInline('solo testo')).toEqual([{ text: 'solo testo' }]);
    expect(parseInline('')).toEqual([]);
  });
  it('ogni sezione ha un titolo e un contenuto', () => {
    for (const s of PRIVACY_SECTIONS) {
      expect(s.title.length).toBeGreaterThan(0);
      expect((s.paragraphs?.length ?? 0) + (s.bullets?.length ?? 0)).toBeGreaterThan(0);
    }
  });
  it('docs/index.html è aggiornato rispetto al contenuto (rigenera con npm run build:privacy)', () => {
    const onDisk = readFileSync('docs/index.html', 'utf8').replace(/\r\n/g, '\n');
    expect(onDisk).toBe(renderPrivacyHtml());
  });
  it('la pagina web non lascia markup grezzo e rende l\'email cliccabile', () => {
    const html = renderPrivacyHtml();
    expect(html).not.toContain('**');
    expect(html).not.toContain('`');
    expect(html).toContain(`<a href="mailto:${PRIVACY_CONTACT}">${PRIVACY_CONTACT}</a>`);
  });
  it('il testo HTML è escapato (nessun tag inatteso)', () => {
    expect(renderPrivacyHtml().match(/<script/g)).toBeNull();
  });
});
