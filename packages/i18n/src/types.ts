// ============================================
// i18n Type Definitions
// ============================================

export type Language = 'en' | 'ta';

// Add more languages here as needed
export const SUPPORTED_LANGUAGES: Language[] = ['en', 'ta'];

export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  ta: 'தமிழ்',
};

// This type will be auto-generated from the en locale
export type TranslationKey = string;
