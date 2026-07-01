/**
 * i18n scaffold. English is complete; Assamese (as), Bengali (bn), Khasi (kha),
 * and Hindi (hi) are PLACEHOLDERS — partially translated, with missing keys
 * falling back to English. Translations should be reviewed by native speakers
 * before any real deployment.
 */

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';
import as from './locales/as.json';
import bn from './locales/bn.json';
import kha from './locales/kha.json';
import hi from './locales/hi.json';

export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'as', label: 'অসমীয়া (Assamese)*' },
  { code: 'bn', label: 'বাংলা (Bengali)*' },
  { code: 'kha', label: 'Khasi*' },
  { code: 'hi', label: 'हिन्दी (Hindi)*' },
];

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    as: { translation: as },
    bn: { translation: bn },
    kha: { translation: kha },
    hi: { translation: hi },
  },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
