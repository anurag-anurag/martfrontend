import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';

export default [
  { ignores: ['**/dist/**', '**/node_modules/**', '**/.npm-cache/**', '**/.qa/**'] },
  js.configs.recommended,
  { files: ['*.mjs','scripts/*.mjs','vite.config.js'], languageOptions: { globals: globals.node } },
  { files: ['deployment/cloudflare/*.mjs'], languageOptions: { globals: globals.node } },
  { files: ['deployment/cloudflare/_worker.js'], languageOptions: { globals: globals.worker } },
  { files: ['public/startup/*.js'], languageOptions: { globals: globals.browser } },
  { files: ['src/**/*.{js,jsx}'], languageOptions: { globals: globals.browser, parserOptions: { ecmaFeatures: { jsx: true } } }, plugins: { react }, rules: { 'react/jsx-uses-vars': 'error', 'react/jsx-no-undef': 'error' } },
  { rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }] } },
];
