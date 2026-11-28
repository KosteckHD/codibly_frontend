import { CircleAlert } from 'lucide-react';
import { useLocale } from './preferences';

export function Loading({ label }: { label: string }) {
  return <div className="feedback loading" role="status"><span className="loading-dot" />{label}</div>;
}

export function Problem({ message, retry }: { message: string; retry?: () => void }) {
  const { t } = useLocale();
  return (
    <div className="problem">
      <p role="alert"><CircleAlert aria-hidden="true" size={18} />{message}</p>
      {retry ? <button className="button secondary" type="button" onClick={retry}>{t('retry')}</button> : null}
    </div>
  );
}
