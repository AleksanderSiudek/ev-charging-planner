import { ROUTES } from '../hooks/useHashRoute';
import type { Route } from '../hooks/useHashRoute';
import { useI18n } from '../i18n/I18nContext';
import type { TranslationKey } from '../i18n/translations';

const LABELS: Record<Route, TranslationKey> = {
  mix: 'nav.mix',
  window: 'nav.window',
  reservations: 'nav.reservations',
};

interface Props {
  route: Route;
  onNavigate: (route: Route) => void;
}

export default function NavTabs({ route, onNavigate }: Props) {
  const { t } = useI18n();

  return (
    <nav className="nav-tabs" aria-label={t('nav.label')}>
      {ROUTES.map(name => (
        <a
          key={name}
          href={`#/${name}`}
          aria-current={route === name ? 'page' : undefined}
          onClick={event => {
            event.preventDefault();
            onNavigate(name);
          }}
        >
          {t(LABELS[name])}
        </a>
      ))}
    </nav>
  );
}
