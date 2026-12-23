'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';

interface ToastOptions {
  message: string;
  tone?: 'neutral' | 'error';
  action?: { label: string; run: () => void };
  /** Runs when the message goes away without its action being used. */
  onExpire?: () => void;
}

interface Toast extends ToastOptions {
  id: number;
}

interface ToastContextValue {
  show: (toast: ToastOptions) => number;
  dismiss: (id: number) => void;
}

const DURATION_MS = 7000;

const ToastContext = createContext<ToastContextValue | null>(null);

export const useToast = (): ToastContextValue => {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
};

const ToastRow = ({ toast, onClose }: { toast: Toast; onClose: (id: number) => void }) => {
  const [isHeld, setIsHeld] = useState(false);
  const { id, message, tone = 'neutral', action, onExpire } = toast;

  const expire = useCallback(() => {
    onClose(id);
    onExpire?.();
  }, [id, onClose, onExpire]);

  useEffect(() => {
    if (isHeld) return;
    const timer = window.setTimeout(expire, DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [isHeld, expire]);

  return (
    <div
      className={`toast flex items-center gap-1 rounded py-1 pl-4 pr-1 shadow-overlay ${
        tone === 'error' ? 'bg-danger text-on-danger' : 'bg-ink text-page'
      }`}
      onPointerEnter={() => setIsHeld(true)}
      onPointerLeave={() => setIsHeld(false)}
      onFocus={() => setIsHeld(true)}
      onBlur={() => setIsHeld(false)}
    >
      <span className="min-w-0 flex-1 py-1.5 [overflow-wrap:anywhere]">{message}</span>
      {action && (
        <button
          type="button"
          className="h-9 shrink-0 rounded px-3 font-semibold underline underline-offset-4 hover:no-underline"
          onClick={() => {
            onClose(id);
            action.run();
          }}
        >
          {action.label}
        </button>
      )}
      <button
        type="button"
        className="grid h-9 w-9 shrink-0 place-items-center rounded opacity-80 hover:opacity-100"
        aria-label="Meldung schliessen"
        onClick={expire}
      >
        <Icon name="close" />
      </button>
    </div>
  );
};

export const ToastProvider = ({ children }: { children: React.ReactNode }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback((toast: ToastOptions) => {
    const id = nextId.current++;
    setToasts((list) => [...list, { ...toast, id }]);
    return id;
  }, []);

  const value = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="log"
        aria-label="Meldungen"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-30 flex flex-col gap-2 sm:left-auto sm:w-96 [&>*]:pointer-events-auto"
      >
        {toasts.map((toast) => (
          <ToastRow key={toast.id} toast={toast} onClose={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
};
