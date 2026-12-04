import { dictionaries } from './translations';
import type { Language, TranslationKey } from './translations';

/** Looks up a text and fills in `{name}` placeholders. */
export function translate(
  language: Language,
  key: TranslationKey,
  params?: Record<string, string | number>,
): string {
  const text = dictionaries[language][key];
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (placeholder, name: string) => String(params[name] ?? placeholder));
}
