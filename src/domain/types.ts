export type RingtoneId = 'classic' | 'chime' | 'pulse' | 'soft';

export type Medicine = {
  id: string;
  name: string;
  /** Principio attivo, valorizzato per i farmaci scelti dal catalogo AIFA. */
  activeIngredient?: string;
  dosage?: string;
  source: 'aifa' | 'manual';
  /** HH:mm, 24h */
  time: string;
  ringtone: RingtoneId;
  /** Unità rimaste (facoltativo): scalate a ogni dose segnata come assunta. */
  stock?: number;
  /** Unità per dose; 1 se non indicato. */
  perDose?: number;
  /** ISO; assente per i farmaci inseriti prima dello storico. */
  createdAt?: string;
  /** Id delle notifiche pianificate dall'OS, necessari per annullarle. */
  notificationIds: string[];
  /** Notifiche di ripetizione (una al minuto) in coda per le prossime occorrenze. */
  followUpIds: string[];
};

export type Repeat = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export type Appointment = {
  id: string;
  doctorType: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm, 24h */
  time: string;
  labelName: string;
  /** #RRGGBB */
  labelColor: string;
  notes?: string;
  /** Minuti di anticipo del promemoria; 0 = nessun promemoria. */
  reminderMinutes: number;
  /** Ripetizione; la data resta quella della prima occorrenza. */
  repeat: Repeat;
  notificationIds: string[];
};

export type CatalogItem = {
  /** Denominazione commerciale */
  n: string;
  /** Principio attivo */
  p: string;
  /** Forma farmaceutica */
  f: string;
  /** Codice ATC */
  a: string;
};

export type Catalog = {
  generatedAt: string;
  source: string;
  items: CatalogItem[];
};
