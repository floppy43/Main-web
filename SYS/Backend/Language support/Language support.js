const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

// Get all available languages
router.get('/available', (req, res) => {
  try {
    const localesPath = path.join(__dirname, '../../locales');
    const languages = fs.readdirSync(localesPath).filter(file => {
      return fs.statSync(path.join(localesPath, file)).isDirectory();
    });

    res.json({
      success: true,
      languages: languages,
      currentLanguage: req.language || 'en'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch languages',
      error: error.message
    });
  }
});

// Change language preference
router.post('/set', (req, res) => {
  try {
    const { language } = req.body;
    const validLanguages = ['en', 'es', 'fr', 'de', 'pt'];

    if (!validLanguages.includes(language)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid language code',
        validLanguages: validLanguages
      });
    }

    res.cookie('i18next', language, { maxAge: 365 * 24 * 60 * 60 * 1000 });
    res.json({
      success: true,
      message: 'Language preference updated',
      language: language
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to set language',
      error: error.message
    });
  }
});

// Get translations for current language
router.get('/translations', (req, res) => {
  try {
    const language = req.language || 'en';
    const translationPath = path.join(__dirname, `../../locales/${language}/translation.json`);

    if (!fs.existsSync(translationPath)) {
      return res.status(404).json({
        success: false,
        message: 'Translation file not found for this language'
      });
    }

    const translations = JSON.parse(fs.readFileSync(translationPath, 'utf8'));
    res.json({
      success: true,
      language: language,
      translations: translations
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch translations',
      error: error.message
    });
  }
});

module.exports = router;
