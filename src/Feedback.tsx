import { CircleAlert } from 'lucide-react';

export function Loading({ label }: { label: string }) {
  return <div className="feedback loading" role="status"><span className="loading-dot" />{label}</div>;
}

export function Problem({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="problem">
      <p role="alert"><CircleAlert aria-hidden="true" size={18} />{message}</p>
      {retry ? <button className="button secondary" type="button" onClick={retry}>Try again</button> : null}
    </div>
  );
}
