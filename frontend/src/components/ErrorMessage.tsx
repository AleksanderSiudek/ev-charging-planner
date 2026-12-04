import { useI18n } from '../i18n/I18nContext';

interface Props {
  message: string;
  onRetry?: () => void;
}

export default function ErrorMessage({ message, onRetry }: Props) {
  const { t } = useI18n();

  return (
    <div className="error-box" role="alert">
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="retry-button" onClick={onRetry}>
          {t('common.retry')}
        </button>
      )}
    </div>
  );
}
