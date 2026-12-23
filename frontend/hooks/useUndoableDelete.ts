'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { messageOf } from '@/lib/errors';
import { useToast } from './useToast';

/**
 * Hides an entry at once but deletes it only when the undo message is gone.
 * Leaving the page counts as "gone". If the browser dies in between, the entry
 * is simply still there. `commit` must be stable.
 */
export const useUndoableDelete = (commit: (id: string) => Promise<void>) => {
  const { show, dismiss } = useToast();
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const pending = useRef(new Map<string, number>());

  const reveal = useCallback((id: string) => {
    setHidden((ids) => new Set([...ids].filter((other) => other !== id)));
  }, []);

  const undo = useCallback(
    (id: string) => {
      const toast = pending.current.get(id);
      if (toast === undefined) return;
      pending.current.delete(id);
      dismiss(toast);
      reveal(id);
    },
    [dismiss, reveal]
  );

  const finish = useCallback(
    (id: string) => {
      if (!pending.current.delete(id)) return;
      commit(id).catch((error: unknown) => {
        reveal(id);
        show({ message: `Nicht gelöscht. ${messageOf(error)}`, tone: 'error' });
      });
    },
    [commit, reveal, show]
  );

  const remove = useCallback(
    (id: string, message: string) => {
      setHidden((ids) => new Set(ids).add(id));
      const toast = show({
        message,
        action: { label: 'Rückgängig', run: () => undo(id) },
        onExpire: () => finish(id),
      });
      pending.current.set(id, toast);
    },
    [finish, show, undo]
  );

  useEffect(() => {
    const entries = pending.current;
    const finishAll = () => {
      for (const [id, toast] of [...entries]) {
        dismiss(toast);
        finish(id);
      }
    };
    const undoLast = (event: KeyboardEvent) => {
      const isTyping = (event.target as HTMLElement).matches('input, textarea, select');
      const last = [...entries.keys()].at(-1);
      if (event.key !== 'z' || !(event.ctrlKey || event.metaKey) || event.shiftKey || isTyping || !last)
        return;
      event.preventDefault();
      undo(last);
    };

    window.addEventListener('pagehide', finishAll);
    window.addEventListener('keydown', undoLast);
    return () => {
      window.removeEventListener('pagehide', finishAll);
      window.removeEventListener('keydown', undoLast);
      finishAll();
    };
  }, [dismiss, finish, undo]);

  return { hidden, remove };
};
