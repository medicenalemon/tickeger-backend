const i18next = require('i18next');
const middleware = require('i18next-http-middleware');
const fs = require('fs');
const path = require('path');

const localesDir = path.join(__dirname, 'locales');

// Ensure locales directories exist
const ensureDirectoryExistence = (filePath) => {
  if (fs.existsSync(filePath)) {
    return true;
  }
  fs.mkdirSync(filePath, { recursive: true });
};

ensureDirectoryExistence(path.join(localesDir, 'es'));
ensureDirectoryExistence(path.join(localesDir, 'en'));

// Create translation files if they don't exist
const esPath = path.join(localesDir, 'es', 'translation.json');
const enPath = path.join(localesDir, 'en', 'translation.json');

if (!fs.existsSync(esPath)) {
  fs.writeFileSync(esPath, JSON.stringify({}, null, 2));
}

if (!fs.existsSync(enPath)) {
  fs.writeFileSync(enPath, JSON.stringify({}, null, 2));
}

i18next
  .use(middleware.LanguageDetector)
  .init({
    preload: ['es', 'en'],
    fallbackLng: 'es',
    backend: {
      loadPath: path.join(__dirname, 'locales/{{lng}}/{{ns}}.json')
    },
    resources: {
      es: {
        translation: require('./locales/es/translation.json')
      },
      en: {
        translation: require('./locales/en/translation.json')
      }
    }
  });

module.exports = {
  i18next,
  middleware
};
