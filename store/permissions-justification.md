# Giustificazioni per le dichiarazioni di Play Console

Testi pronti da incollare nei moduli. Modifica solo se cambia il comportamento dell'app.

## USE_FULL_SCREEN_INTENT (dichiarazione "Full-screen intent")

**English (consigliato per il revisore)**

RememberYourPill is a medication reminder. The core function is an alarm that the user schedules for each medicine
(time and ringtone chosen by the user). At the scheduled time, when the phone is locked or the screen is off, the app
shows a full-screen alarm with a single action to confirm the dose was taken ("Assunta"), exactly like an alarm clock.
Missing a dose can have health consequences, so a heads-up notification that disappears after a few seconds is not
enough. The full-screen intent is used only for alarms the user explicitly created, never for ads, promotions or
engagement. Without the permission, the alarm falls back to a normal notification that keeps sounding until dismissed.

**Italiano**

RememberYourPill è un promemoria per farmaci. La funzione principale è un allarme che l'utente imposta per ogni farmaco
(orario e suoneria scelti da lui). All'orario stabilito, a telefono bloccato o con lo schermo spento, l'app mostra un
allarme a schermo intero con un'unica azione per confermare l'assunzione ("Assunta"), come una sveglia. Saltare una dose
può avere conseguenze sulla salute: una notifica che sparisce dopo pochi secondi non basta. Il permesso è usato solo per
allarmi creati esplicitamente dall'utente, mai per pubblicità o promozioni. Senza il permesso l'allarme diventa una
normale notifica che continua a suonare finché non viene chiusa.

## SCHEDULE_EXACT_ALARM (dichiarazione "Exact alarms")

**English**

The app sends medication and doctor-appointment reminders at the exact time set by the user. A delay of several minutes
can make a dose late, so inexact delivery is not acceptable for the core functionality. Exact alarms are only scheduled
for reminders the user created.

**Italiano**

L'app invia promemoria di farmaci e visite all'ora esatta impostata dall'utente. Un ritardo di alcuni minuti può far
assumere una dose in ritardo, quindi la consegna approssimata non è accettabile per la funzione principale. Le sveglie
esatte sono pianificate solo per promemoria creati dall'utente.
