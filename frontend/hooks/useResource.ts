'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { messageOf } from '@/lib/errors';

type ResourceState<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error'; message: string };

const STALE_AFTER_MS = 60_000;

/**
 * Loads data and keeps it for the lifetime of the component. `load` must be
 * stable. Coming back to the tab after a while reloads quietly.
 */
export const useResource = <T>(load: () => Promise<T>) => {
  const [state, setState] = useState<ResourceState<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const changes = useRef(0);

  useEffect(() => {
    let current = true;
    let loadedAt = 0;

    const run = (quiet: boolean) => {
      const before = changes.current;
      load().then(
        (data) => {
          loadedAt = Date.now();
          // Something changed on screen while loading: this answer is older.
          if (current && !(quiet && before !== changes.current)) setState({ status: 'ready', data });
        },
        (error: unknown) => {
          if (current && !quiet) setState({ status: 'error', message: messageOf(error) });
        }
      );
    };

    const refresh = () => {
      const isStale = loadedAt > 0 && Date.now() - loadedAt > STALE_AFTER_MS;
      if (document.visibilityState === 'visible' && isStale) run(true);
    };

    run(false);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      current = false;
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load, attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((count) => count + 1);
  }, []);

  const change = useCallback((next: (data: T) => T) => {
    changes.current += 1;
    setState((state) => (state.status === 'ready' ? { status: 'ready', data: next(state.data) } : state));
  }, []);

  return { state, retry, change };
};
