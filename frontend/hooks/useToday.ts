'use client';

import { useSyncExternalStore } from 'react';
import { localDay, type Day } from '@/lib/dates';

// The board often stays open overnight, so "heute" has to move on by itself.
const subscribe = (listener: () => void) => {
  const timer = window.setInterval(listener, 60_000);
  document.addEventListener('visibilitychange', listener);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', listener);
  };
};

const read = (): Day => localDay(new Date());

export const useToday = (): Day => useSyncExternalStore(subscribe, read, read);
