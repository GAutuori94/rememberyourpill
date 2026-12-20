const fs = require('node:fs');
const path = require('node:path');
const { withDangerousMod } = require('expo/config-plugins');
const { patchBuilderSource } = require('./patchInsistent');

const RELATIVE = 'android/src/main/java/expo/modules/notifications/notifications/presentation/builders/ExpoNotificationBuilder.kt';

module.exports = function withInsistentNotifications(config) {
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const pkgDir = path.dirname(require.resolve('expo-notifications/package.json', { paths: [cfg.modRequest.projectRoot] }));
      const file = path.join(pkgDir, RELATIVE);
      fs.writeFileSync(file, patchBuilderSource(fs.readFileSync(file, 'utf8')));
      return cfg;
    },
  ]);
};
