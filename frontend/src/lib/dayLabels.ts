import type { TranslationKey } from '../i18n/translations';
import { todayInUk } from './time';

const DAY_LABEL_KEYS: TranslationKey[] = ['day.today', 'day.tomorrow', 'day.dayAfter'];

// The label comes from the date, not the position in the list, because the API can skip a day.
export function dayLabel(date: string, t: (key: TranslationKey) => string, today = todayInUk()): string {
  const daysFromToday = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  const key = DAY_LABEL_KEYS[daysFromToday];
  return key ? t(key) : date;
}
