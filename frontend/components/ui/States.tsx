import { Button } from './Button';

/** Appears after a moment, so that quick answers do not flicker. */
export const Loading = ({ label }: { label: string }) => (
  <p role="status" className="loading py-10 text-muted">
    {label}
  </p>
);

export const LoadError = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <div role="alert" className="max-w-xl border-l-4 border-danger bg-surface px-5 py-4">
    <h1 className="text-lg font-bold">Nicht geladen</h1>
    <p>{message}</p>
    <Button className="mt-3" onClick={onRetry}>
      Noch einmal versuchen
    </Button>
  </div>
);

export const FormError = ({ message }: { message: string | null }) =>
  message && (
    <p role="alert" className="border-l-4 border-danger bg-sunken px-3 py-2">
      {message}
    </p>
  );

interface EmptyProps {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}

export const Empty = ({ title, children, action }: EmptyProps) => (
  <div className="max-w-xl py-10">
    <h2 className="text-xl font-bold">{title}</h2>
    {children && <p className="mt-1 text-muted">{children}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);
