// Patch a expo-notifications (Android), applicata in compilazione da withInsistentNotifications:
//  - data.insistent === true  → FLAG_INSISTENT: il suono si ripete finché la notifica non viene toccata o rimossa;
//  - data.fullScreen === true → full-screen intent + categoria ALARM: a telefono bloccato/schermo spento
//    apre l'app direttamente (come una sveglia).
const ORIGINAL_ANCHOR = '    return builder.build()\n  }\n';
const BUILT_ANCHOR = '    val built = builder.build()\n';

const INSISTENT_REPLACEMENT = `    val built = builder.build()
    // Aggiunto da plugins/withInsistentNotifications: suono in loop finché la notifica non viene toccata o rimossa.
    if (content.body?.optBoolean("insistent", false) == true) {
      built.flags = built.flags or Notification.FLAG_INSISTENT
    }
    return built
  }
`;

const FULLSCREEN_BLOCK = `    // Aggiunto da plugins/withInsistentNotifications: allarme a schermo intero (richiede USE_FULL_SCREEN_INTENT).
    if (content.body?.optBoolean("fullScreen", false) == true) {
      val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      if (launchIntent != null) {
        launchIntent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK or android.content.Intent.FLAG_ACTIVITY_CLEAR_TOP)
        val fullScreen = android.app.PendingIntent.getActivity(
          context,
          0,
          launchIntent,
          android.app.PendingIntent.FLAG_IMMUTABLE or android.app.PendingIntent.FLAG_UPDATE_CURRENT
        )
        builder.setFullScreenIntent(fullScreen, true)
        builder.setCategory(NotificationCompat.CATEGORY_ALARM)
      }
    }
`;

/** Idempotente e a passi indipendenti. Lancia se il sorgente della libreria è cambiato e la patch non è applicabile. */
function patchBuilderSource(source) {
  let src = source.replace(/\r\n/g, '\n');
  if (!src.includes('FLAG_INSISTENT')) {
    if (src.split(ORIGINAL_ANCHOR).length !== 2) {
      throw new Error('withInsistentNotifications: punto di innesto non trovato in ExpoNotificationBuilder.kt (versione di expo-notifications cambiata?)');
    }
    src = src.replace(ORIGINAL_ANCHOR, INSISTENT_REPLACEMENT);
  }
  if (!src.includes('setFullScreenIntent')) {
    if (src.split(BUILT_ANCHOR).length !== 2) {
      throw new Error('withInsistentNotifications: punto di innesto full-screen non trovato in ExpoNotificationBuilder.kt');
    }
    src = src.replace(BUILT_ANCHOR, FULLSCREEN_BLOCK + BUILT_ANCHOR);
  }
  return src;
}

module.exports = { patchBuilderSource };
