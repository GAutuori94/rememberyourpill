// Estende app.json: nelle build di produzione si rimuove SYSTEM_ALERT_WINDOW (overlay sopra altre app),
// che serve solo agli strumenti di sviluppo e non va dichiarato su Play Store.
module.exports = ({ config }) => {
  if (process.env.EAS_BUILD_PROFILE !== 'production') return config;
  const blocked = config.android?.blockedPermissions ?? [];
  return {
    ...config,
    android: { ...config.android, blockedPermissions: [...blocked, 'android.permission.SYSTEM_ALERT_WINDOW'] },
  };
};
