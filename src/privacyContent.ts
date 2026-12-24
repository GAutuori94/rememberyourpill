/**
 * Unica fonte del testo dell'informativa sulla privacy: alimenta la schermata dell'app e la pagina web
 * (docs/index.html, generata con `npm run build:privacy`) indicata su Play Console.
 * Markup inline ammesso nei testi: **grassetto** e `codice`.
 */
export type PrivacySection = { title: string; paragraphs?: string[]; bullets?: string[]; after?: string[] };

export const PRIVACY_TITLE = 'RememberYourPill – Informativa sulla privacy';
export const PRIVACY_UPDATED = '24 dicembre 2026';
export const PRIVACY_CONTACT = 'gixtechboy@gmail.com';

export const PRIVACY_SECTIONS: PrivacySection[] = [
  {
    title: 'In sintesi',
    paragraphs: [
      'RememberYourPill non ha account, non ha server propri e non raccoglie i tuoi dati: farmaci, orari, appuntamenti ed etichette restano **solo sul tuo telefono**. Non c’è pubblicità né strumenti di analisi o tracciamento.',
    ],
  },
  {
    title: 'Dati che l’app salva sul dispositivo',
    bullets: [
      'Nome, dosaggio, orario e suoneria dei farmaci che inserisci.',
      'Appuntamenti medici: tipo di medico, data, ora, etichetta, note e anticipo del promemoria.',
      'Lo storico delle dosi segnate come assunte (ultimi 90 giorni).',
      'Se la indichi, la quantità di compresse rimaste.',
    ],
    after: [
      'Questi dati non vengono inviati a nessuno e non vengono inclusi nei backup automatici di Android. Si cancellano eliminandoli dall’app o disinstallando l’app.',
    ],
  },
  {
    title: 'Connessioni di rete',
    paragraphs: [
      'L’app scarica periodicamente un elenco pubblico di medicinali da `raw.githubusercontent.com` (servizio di GitHub), con connessione cifrata (HTTPS). L’elenco deriva dai dati aperti di AIFA – Agenzia Italiana del Farmaco (licenza CC BY 4.0). Nella richiesta non viene inviato alcun dato personale; come per ogni connessione internet, il servizio può vedere l’indirizzo IP del dispositivo. La ricerca dei farmaci avviene in locale.',
    ],
  },
  {
    title: 'Permessi richiesti',
    bullets: [
      '**Notifiche**: per ricordarti farmaci e appuntamenti.',
      '**Sveglie e promemoria (orari esatti)**: perché i promemoria arrivino all’ora impostata.',
      '**Notifiche a schermo intero**: per mostrare l’allarme del farmaco anche a telefono bloccato.',
      '**Vibrazione** e **Internet** (solo per scaricare l’elenco dei farmaci).',
    ],
    after: ['L’app non accede a fotocamera, microfono, posizione, contatti, foto o file.'],
  },
  {
    title: 'Avvertenza medica',
    paragraphs: [
      'RememberYourPill è un promemoria e **non è un dispositivo medico**. Non fornisce diagnosi né indicazioni terapeutiche e non sostituisce il parere del medico o del farmacista. L’elenco dei farmaci è informativo e può non essere aggiornato: verifica sempre la prescrizione.',
    ],
  },
  {
    title: 'Minori e diritti',
    paragraphs: [
      `L’app non è rivolta ai minori di 14 anni. Poiché i dati non lasciano il tuo dispositivo, non siamo in possesso di dati personali che ti riguardano: puoi modificarli o cancellarli in qualsiasi momento dall’app. Per domande sulla privacy puoi scrivere a: ${PRIVACY_CONTACT}.`,
    ],
  },
  {
    title: 'Modifiche',
    paragraphs: ['Eventuali cambiamenti a questa informativa saranno pubblicati su questa pagina con una nuova data di aggiornamento.'],
  },
];

export type InlineChunk = { text: string; bold?: boolean; code?: boolean };

/** Spezza un testo con **grassetto** e `codice` in frammenti: lo stesso parser serve app e pagina web. */
export function parseInline(text: string): InlineChunk[] {
  const out: InlineChunk[] = [];
  const re = /\*\*(.+?)\*\*|`(.+?)`/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push(m[1] !== undefined ? { text: m[1], bold: true } : { text: m[2], code: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
