const { withAndroidManifest } = require('expo/config-plugins');

/** Permette alla MainActivity di apparire sopra la schermata di blocco e di accendere lo schermo (allarme a schermo intero). */
module.exports = function withFullScreenAlarm(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    const main = app?.activity?.find((a) => a.$['android:name'] === '.MainActivity');
    if (!main) throw new Error('withFullScreenAlarm: .MainActivity non trovata nel manifest');
    main.$['android:showWhenLocked'] = 'true';
    main.$['android:turnScreenOn'] = 'true';
    return cfg;
  });
};
