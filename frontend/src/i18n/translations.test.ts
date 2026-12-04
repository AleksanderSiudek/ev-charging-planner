import { describe, expect, it } from 'vitest';
import { translate } from './translate';
import { en, pl } from './translations';
import type { TranslationKey } from './translations';

const keys = Object.keys(en) as TranslationKey[];
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();

describe('translations', () => {
  it('has the same keys in English and Polish', () => {
    expect(Object.keys(pl).sort()).toEqual([...keys].sort());
  });

  it('has no empty texts', () => {
    for (const key of keys) {
      expect(en[key].trim(), `en ${key}`).not.toBe('');
      expect(pl[key].trim(), `pl ${key}`).not.toBe('');
    }
  });

  it('uses the same {placeholders} in both languages', () => {
    for (const key of keys) {
      expect(placeholders(pl[key]), key).toEqual(placeholders(en[key]));
    }
  });
});

describe('translate', () => {
  it('fills in placeholders', () => {
    expect(translate('en', 'form.created', { charger: 'Charger A1', start: 'Mon 15 Jan' })).toBe(
      'Reserved Charger A1 for Mon 15 Jan.',
    );
    expect(translate('pl', 'form.hours', { count: 3 })).toBe('3 godz.');
  });

  it('keeps a placeholder visible when its value is missing', () => {
    expect(translate('en', 'form.hours', {})).toBe('{count} h');
  });

  it('returns plain texts unchanged', () => {
    expect(translate('en', 'common.retry')).toBe('Try again');
    expect(translate('pl', 'common.retry')).toBe('Spróbuj ponownie');
  });
});
