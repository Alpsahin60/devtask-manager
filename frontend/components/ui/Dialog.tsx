'use client';

import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Button, IconButton } from './Button';
import { Icon } from './Icon';

interface DialogProps {
  title: string;
  onClose: () => void;
  /** `side` leaves the board visible while a task is open. */
  variant?: 'center' | 'side';
  /** Asks before unsaved input is thrown away. */
  isDirty?: boolean;
  children: React.ReactNode;
}

export const Dialog = ({ title, onClose, variant = 'center', isDirty = false, children }: DialogProps) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [isAsking, setIsAsking] = useState(false);

  // Layout effect, so that close() still finds the element in the page and the
  // browser can hand the focus back to where it was.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // Left alone, the browser would start on the close button.
    dialog?.querySelector<HTMLElement>('input, textarea')?.focus();
    return () => dialog?.close();
  }, []);

  const requestClose = () => {
    if (isDirty) setIsAsking(true);
    else onClose();
  };

  // Browsers let a repeated Escape close the dialog without asking the page.
  const handleClosed = () => {
    if (ref.current && !ref.current.open) onClose();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={`dialog dialog-${variant} bg-surface text-ink shadow-overlay`}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClose={handleClosed}
      onPointerDown={(event) => {
        if (event.target === ref.current) requestClose();
      }}
    >
      <div className="flex max-h-full min-h-0 flex-col">
        <header className="flex items-center justify-between gap-4 pb-2 pl-5 pr-3 pt-4">
          <h2 id={titleId} className="text-xl font-bold">
            {title}
          </h2>
          <IconButton label="Schliessen" onClick={requestClose}>
            <Icon name="close" />
          </IconButton>
        </header>
        <div className="min-h-0 overflow-y-auto px-5 pb-5 pt-1">{children}</div>
        {isAsking && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-2 border-t border-line bg-sunken px-5 py-3"
          >
            <p className="mr-auto">Deine Änderungen sind nicht gespeichert.</p>
            <Button onClick={onClose}>Verwerfen</Button>
            <Button variant="primary" autoFocus onClick={() => setIsAsking(false)}>
              Weiter bearbeiten
            </Button>
          </div>
        )}
      </div>
    </dialog>
  );
};
