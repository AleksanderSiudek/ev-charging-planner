import { useCallback, useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import { usePersistentState } from '../hooks/usePersistentState';
import type { Locale } from '../lib/time';
import { I18nContext } from './I18nContext';
import type { TranslateFn } from './I18nContext';
import { translate } from './translate';
import type { Language } from './translations';

const LOCALES: Record<Language, Locale> = { en: 'en-GB', pl: 'pl-PL' };

function detectLanguage(): Language {
  return navigator.language.toLowerCase().startsWith('pl') ? 'pl' : 'en';
}

export default function I18nProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = usePersistentState('language', detectLanguage());
  const language: Language = stored === 'pl' ? 'pl' : 'en';

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const t = useCallback<TranslateFn>((key, params) => translate(language, key, params), [language]);
  const value = useMemo(
    () => ({ language, setLanguage: setStored, t, locale: LOCALES[language] }),
    [language, setStored, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
