// ============================================
// i18n Configuration
// ============================================

import i18n from 'i18next';
import { initReactI18next, useTranslation as useI18nTranslation } from 'react-i18next';
import { en } from './locales/en';
import { ta } from './locales/ta';
import type { Language } from './types';

const resources = {
  en: { translation: en },
  ta: { translation: ta },
};

export const initI18n = (defaultLanguage: Language = 'en') => {
  i18n.use(initReactI18next).init({
    resources,
    lng: defaultLanguage,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false, // React already escapes
    },
    react: {
      useSuspense: false,
    },
  });

  return i18n;
};

export const useTranslation = () => {
  const { t, i18n: i18nInstance } = useI18nTranslation();
  return {
    t,
    language: i18nInstance.language as Language,
    changeLanguage: (lang: Language) => i18nInstance.changeLanguage(lang),
  };
};

export const changeLanguage = (lang: Language) => {
  return i18n.changeLanguage(lang);
};

export const getCurrentLanguage = (): Language => {
  return i18n.language as Language;
};

export default i18n;
