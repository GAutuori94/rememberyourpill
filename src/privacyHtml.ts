import { PRIVACY_CONTACT, PRIVACY_SECTIONS, PRIVACY_TITLE, PRIVACY_UPDATED, parseInline, type PrivacySection } from './privacyContent.ts';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(text: string): string {
  return parseInline(text)
    .map((c) => {
      const safe = esc(c.text).replace(PRIVACY_CONTACT, `<a href="mailto:${PRIVACY_CONTACT}">${PRIVACY_CONTACT}</a>`);
      return c.bold ? `<strong>${safe}</strong>` : c.code ? `<code>${safe}</code>` : safe;
    })
    .join('');
}

const section = (s: PrivacySection) =>
  [
    '  <section>',
    `    <h2>${esc(s.title)}</h2>`,
    ...(s.paragraphs ?? []).map((p) => `    <p>${inline(p)}</p>`),
    ...(s.bullets ? ['    <ul>', ...s.bullets.map((b) => `      <li>${inline(b)}</li>`), '    </ul>'] : []),
    ...(s.after ?? []).map((p) => `    <p>${inline(p)}</p>`),
    '  </section>',
  ].join('\n');

/** Pagina web pubblica dell'informativa, generata dallo stesso contenuto mostrato nell'app. */
export function renderPrivacyHtml(): string {
  return `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(PRIVACY_TITLE)}</title>
  <style>
    :root { color-scheme: light dark; --bg:#f2f7f5; --fg:#1d2b28; --muted:#566663; --link:#24756a; --card:#fff; }
    @media (prefers-color-scheme: dark) { :root { --bg:#0e1614; --fg:#e5efec; --muted:#a3b5b1; --link:#5cc4b5; --card:#17231f; } }
    body { margin:0; background:var(--bg); color:var(--fg); font:16px/1.6 system-ui, sans-serif; }
    main { max-width: 46rem; margin: 0 auto; padding: 1.5rem 1rem 3rem; }
    section { background:var(--card); border-radius:16px; padding:1rem 1.25rem; margin:1rem 0; }
    h1 { font-size:1.6rem; } h2 { font-size:1.15rem; margin-top:0; }
    a { color:var(--link); } .muted { color:var(--muted); }
  </style>
</head>
<body>
<main>
  <h1>${esc(PRIVACY_TITLE)}</h1>
  <p class="muted">Ultimo aggiornamento: ${esc(PRIVACY_UPDATED)}</p>

${PRIVACY_SECTIONS.map(section).join('\n\n')}
</main>
</body>
</html>
`;
}
