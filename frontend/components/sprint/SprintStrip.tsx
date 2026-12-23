import { daysBetween, eachDay, formatLong, formatWeekday, isWeekend, type Day } from '@/lib/dates';

export interface DayMark {
  /** Up to three ticks under the day. */
  count: number;
  isLate?: boolean;
  text: string;
}

interface SprintStripProps {
  start: Day;
  end: Day;
  today: Day;
  marks: ReadonlyMap<Day, DayMark>;
  /** With `onSelect` every day is a button, otherwise the strip is a picture. */
  /** What a tick stands for. */
  legend?: string;
  selected?: Day;
  onSelect?: (day: Day) => void;
}

const tone = (day: Day, today: Day): string => {
  if (day === today) return 'bg-today text-on-today font-bold';
  if (day < today) return 'bg-sunken text-muted';
  return isWeekend(day) ? 'bg-surface text-muted' : 'bg-surface text-ink';
};

/** The sprint as a row of days. Phones get one row per week. */
export const SprintStrip = ({ start, end, today, marks, legend, selected, onSelect }: SprintStripProps) => {
  const days = eachDay(start, end);

  return (
    <>
      <div
        role={onSelect ? 'group' : undefined}
        aria-label={onSelect ? 'Tage des Sprints' : undefined}
        aria-hidden={onSelect ? undefined : true}
        style={{ '--days': daysBetween(start, end) + 1 } as React.CSSProperties}
        className="grid grid-cols-7 gap-0.5 sm:grid-cols-[repeat(var(--days),minmax(0,1fr))]"
      >
        {days.map((day) => {
          const mark = marks.get(day);
          const content = (
            <>
              <span className="block truncate text-sm font-normal leading-tight">{formatWeekday(day)}</span>
              <span className="block text-lg leading-tight">{Number(day.slice(8))}</span>
              <span className="mt-1 flex h-1 justify-center gap-0.5">
                {Array.from({ length: Math.min(3, mark?.count ?? 0) }, (_, index) => (
                  <span
                    key={index}
                    className={`h-1 w-2 ${mark?.isLate ? 'bg-danger' : day === today ? 'bg-on-today' : 'bg-accent'}`}
                  />
                ))}
              </span>
            </>
          );
          const className = `block min-w-0 rounded-sm px-0.5 pb-1.5 pt-1 text-center ${tone(day, today)}`;

          return onSelect ? (
            <button
              key={day}
              type="button"
              onClick={() => onSelect(day)}
              aria-pressed={day === selected}
              aria-current={day === today ? 'date' : undefined}
              aria-label={[formatLong(day), day === today && 'heute', mark?.text].filter(Boolean).join(', ')}
              className={`${className} hover:brightness-95 aria-pressed:outline aria-pressed:outline-2 aria-pressed:-outline-offset-2 aria-pressed:outline-ink`}
            >
              {content}
            </button>
          ) : (
            <div key={day} className={className}>
              {content}
            </div>
          );
        })}
      </div>
      {legend && marks.size > 0 && (
        <p aria-hidden="true" className="mt-1.5 flex items-center gap-2 text-sm text-muted">
          <span className="h-1 w-2 bg-accent" />
          {legend}
        </p>
      )}
    </>
  );
};
