import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import AppProviders from '../AppProviders';
import type { Language } from '../i18n/translations';

/** Renders a component with the theme and language providers, in English unless told otherwise. */
export function renderWithProviders(ui: ReactElement, { language = 'en' }: { language?: Language } = {}) {
  localStorage.setItem('language', language);
  return render(<AppProviders>{ui}</AppProviders>);
}
