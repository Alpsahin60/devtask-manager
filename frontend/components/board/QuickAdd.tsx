'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { messageOf } from '@/lib/errors';

interface QuickAddProps {
  columnLabel: string;
  onAdd: (title: string) => Promise<void>;
}

/** Title, Enter, next title. Everything else can wait until the task is opened. */
export const QuickAdd = ({ columnLabel, onAdd }: QuickAddProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);

  if (!isOpen) {
    return (
      <button
        ref={openerRef}
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex h-10 w-full items-center gap-2 rounded px-3 text-muted hover:bg-surface hover:text-ink"
      >
        <Icon name="plus" />
        <span>
          Aufgabe <span className="sr-only">in «{columnLabel}» </span>hinzufügen
        </span>
      </button>
    );
  }

  const close = () => {
    setIsOpen(false);
    setTitle('');
    setError(null);
    requestAnimationFrame(() => openerRef.current?.focus());
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || isBusy) return;
    setIsBusy(true);
    setError(null);
    try {
      await onAdd(title.trim());
      setTitle('');
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded bg-surface p-2">
      <input
        autoFocus
        aria-label={`Titel der neuen Aufgabe in «${columnLabel}»`}
        placeholder="Was ist zu tun?"
        value={title}
        maxLength={100}
        onChange={(event) => setTitle(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && close()}
        className="h-10 w-full rounded border border-edge bg-surface px-3 placeholder:text-muted"
      />
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="mt-2 flex gap-2">
        <Button type="submit" variant="primary" isBusy={isBusy}>
          Hinzufügen
        </Button>
        <Button variant="quiet" onClick={close}>
          Fertig
        </Button>
      </div>
    </form>
  );
};
