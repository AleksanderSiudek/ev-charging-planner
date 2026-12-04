import { createContext, useContext } from 'react';
import type { Locale } from '../lib/time';
import type { Language, TranslationKey } from './translations';

export type TranslateFn = (key: TranslationKey, params?: Record<string, string | number>) => string;

export interface I18nContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: TranslateFn;
  locale: Locale;
}

export const I18nContext = createContext<I18nContextValue | null>(null);

export function useI18n(): I18nContextValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used inside <I18nProvider>');
  return value;
}
