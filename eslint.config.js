const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  globalIgnores(['node_modules/', 'dist/', '.expo/', 'android/', 'ios/', 'assets/']),
  {
    // Script Node e plugin di build: girano fuori da React Native.
    files: ['scripts/**', 'plugins/**'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['jest.setup.js', '__tests__/**'],
    languageOptions: { globals: globals.jest },
  },
  {
    // TypeScript verifica già i nomi esportati (tsc --noEmit); il plugin import non risolve gli export * di expo-notifications.
    files: ['**/*.ts', '**/*.tsx'],
    rules: { 'import/namespace': 'off' },
  },
]);
