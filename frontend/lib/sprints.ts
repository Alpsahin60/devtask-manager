import type { RetroCategory, SprintStatus } from '@/types';
import { addDays, daysBetween, type Day } from './dates.ts';

export const SPRINT_STATUS_LABEL: Record<SprintStatus, string> = {
  active: 'Läuft',
  planned: 'Geplant',
  completed: 'Abgeschlossen',
  cancelled: 'Abgebrochen',
};

export const RETRO_CATEGORIES: RetroCategory[] = ['glad', 'sad', 'mad'];

export const RETRO_LABEL: Record<RetroCategory, string> = {
  glad: 'Gefreut',
  sad: 'Enttäuscht',
  mad: 'Geärgert',
};

/** "Sprint 9" after "Sprint 8: Suche", otherwise nothing. */
export const suggestName = (names: string[]): string => {
  const numbers = names.map((name) => Number(/^Sprint (\d+)/.exec(name)?.[1] ?? 0));
  const highest = Math.max(0, ...numbers);
  return highest > 0 || names.length === 0 ? `Sprint ${highest + 1}` : '';
};

export const defaultRange = (today: Day): { start: Day; end: Day } => ({
  start: today,
  end: addDays(today, 13),
});

/** The day a standup is most likely about: today, or the nearest day in the sprint. */
export const nearestDay = (start: Day, end: Day, today: Day): Day =>
  daysBetween(today, start) > 0 ? start : daysBetween(end, today) > 0 ? end : today;
