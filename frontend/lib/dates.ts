// Deadlines, sprint dates and standups are whole days. The API stores them as
// midnight UTC, so the first ten characters are the day, whatever the time zone.
export type Day = string;

const MS_PER_DAY = 86_400_000;

export const dayOf = (iso: string): Day => iso.slice(0, 10);

export const toIso = (day: Day): string => `${day}T00:00:00.000Z`;

/** The current day on the user's clock, not in UTC. */
export const localDay = (now: Date): Day => {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const date = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${date}`;
};

export const addDays = (day: Day, count: number): Day =>
  dayOf(new Date(Date.parse(toIso(day)) + count * MS_PER_DAY).toISOString());

/** Days from `from` to `to`, negative if `to` is earlier. */
export const daysBetween = (from: Day, to: Day): number =>
  Math.round((Date.parse(toIso(to)) - Date.parse(toIso(from))) / MS_PER_DAY);

export const eachDay = (from: Day, to: Day): Day[] =>
  Array.from({ length: Math.max(0, daysBetween(from, to) + 1) }, (_, i) => addDays(from, i));

export const isWeekend = (day: Day): boolean => [0, 6].includes(new Date(toIso(day)).getUTCDay());

const formatter = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat('de-CH', { ...options, timeZone: 'UTC' });
  return (day: Day): string => format.format(new Date(toIso(day)));
};

export const formatWeekday = formatter({ weekday: 'short' });
export const formatWeekdayLong = formatter({ weekday: 'long' });
export const formatLong = formatter({ weekday: 'long', day: 'numeric', month: 'long' });
const formatShort = formatter({ day: 'numeric', month: 'short' });
const formatWithYear = formatter({ day: 'numeric', month: 'short', year: 'numeric' });

export const formatDay = (day: Day, today: Day): string =>
  day.slice(0, 4) === today.slice(0, 4) ? formatShort(day) : formatWithYear(day);

export const formatRange = (from: Day, to: Day): string =>
  `${from.slice(0, 4) === to.slice(0, 4) ? formatShort(from) : formatWithYear(from)} bis ${formatWithYear(to)}`;

/** Deadline in the words one would use: heute, morgen, Freitag, 14. Jan. */
export const formatDue = (day: Day, today: Day): string => {
  const distance = daysBetween(today, day);
  if (distance === 0) return 'heute';
  if (distance === 1) return 'morgen';
  if (distance === -1) return 'gestern';
  if (distance > 1 && distance < 7) return formatWeekdayLong(day);
  return formatDay(day, today);
};

export interface SprintProgress {
  length: number;
  /** 1 on the first day, 0 before it, more than `length` afterwards. */
  current: number;
  text: string;
}

const count = (n: number): string => (n === 1 ? '1 Tag' : `${n} Tage`);

export const sprintProgress = (start: Day, end: Day, today: Day): SprintProgress => {
  const length = daysBetween(start, end) + 1;
  const current = daysBetween(start, today) + 1;
  const left = daysBetween(today, end);

  let text = `Tag ${current} von ${length}, noch ${count(left)}`;
  if (current < 1) text = `Beginnt in ${1 - current === 1 ? '1 Tag' : `${1 - current} Tagen`}`;
  else if (left === 0) text = `Tag ${current} von ${length}, endet heute`;
  else if (left < 0) text = `Seit ${left === -1 ? '1 Tag' : `${-left} Tagen`} über dem Enddatum`;

  return { length, current: Math.max(0, current), text };
};
