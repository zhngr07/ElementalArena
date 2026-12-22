import React, { createContext, useContext, useMemo } from 'react';
import { EN_DICT } from './en.ts';
import { RU_DICT } from './ru.ts';
import type { LanguageCode, TranslationDictionary } from './types.ts';

export type { LanguageCode, TranslationDictionary };

export const DICTIONARIES: Record<LanguageCode, TranslationDictionary> = {
  ru: RU_DICT,
  en: EN_DICT,
};

export function detectInitialLanguage(): LanguageCode {
  try {
    const saved = localStorage.getItem('elemental_arena_lang_v1');
    if (saved === 'ru' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  if (typeof navigator !== 'undefined') {
    const navLang = (navigator.language || '').toLowerCase();
    if (navLang.startsWith('en')) return 'en';
    if (navLang.startsWith('ru') || navLang.startsWith('kk') || navLang.startsWith('uk') || navLang.startsWith('be')) {
      return 'ru';
    }
  }
  // Russian is the primary default language in Prototype 0.9
  return 'ru';
}

export function getDictionary(lang: LanguageCode): TranslationDictionary {
  return DICTIONARIES[lang] ?? RU_DICT;
}

interface I18nContextValue {
  lang: LanguageCode;
  t: TranslationDictionary;
  setLanguage: (lang: LanguageCode) => void;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'ru',
  t: RU_DICT,
  setLanguage: () => {},
});

export const I18nProvider: React.FC<{
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  children: React.ReactNode;
}> = ({ language, onChangeLanguage, children }) => {
  const value = useMemo<I18nContextValue>(
    () => ({
      lang: language,
      t: getDictionary(language),
      setLanguage: onChangeLanguage,
    }),
    [language, onChangeLanguage],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
