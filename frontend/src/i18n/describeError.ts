import { ApiError } from '../api';
import type { TranslateFn } from './I18nContext';
import type { TranslationKey } from './translations';

// Backend error codes we have a translated, user-friendly text for.
const CODE_MESSAGES = new Map<string, TranslationKey>([
  ['SLOT_TAKEN', 'error.slotTaken'],
  ['RESERVATION_IN_PAST', 'error.startInPast'],
  ['NOT_FOUND', 'error.notFound'],
  ['UPSTREAM_UNAVAILABLE', 'error.upstream'],
  ['INTERNAL_ERROR', 'error.server'],
]);

/** A plain-language, translated message for an error. Never exposes raw status codes, paths or stack traces. */
export function describeError(error: Error, t: TranslateFn): string {
  if (error instanceof ApiError) {
    if (error.status === 0) return t('error.network');

    const key = error.code ? CODE_MESSAGES.get(error.code) : undefined;
    if (key) return t(key);

    if (error.status >= 500) return t('error.server');
    if (error.message) return error.message; // e.g. a validation message from the backend
  }
  return t('error.generic');
}
