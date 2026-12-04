import { useI18n } from '../i18n/I18nContext';
import { useTheme } from '../theme/ThemeContext';

export default function Header() {
  const { t, language, setLanguage } = useI18n();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="app-header">
      <div className="app-header-text">
        <h1>{t('app.title')}</h1>
        <p>{t('app.subtitle')}</p>
      </div>

      <div className="app-header-controls">
        <div className="segmented" role="group" aria-label={t('language.label')}>
          {(['en', 'pl'] as const).map(code => (
            <button
              key={code}
              type="button"
              aria-pressed={language === code}
              onClick={() => setLanguage(code)}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </div>

        <button type="button" className="ghost-button" onClick={toggleTheme}>
          {theme === 'dark' ? t('theme.switchToLight') : t('theme.switchToDark')}
        </button>
      </div>
    </header>
  );
}
