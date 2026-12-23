import type { TaskPriority } from '@/types';
import { PRIORITY_LABEL } from '@/lib/tasks';

const FILLED: Record<TaskPriority, number> = { high: 3, medium: 2, low: 1 };

/** Told apart by the number of bars, not by colour. */
export const PriorityMark = ({ priority }: { priority: TaskPriority }) => (
  <span className="inline-flex items-center gap-1.5">
    <svg viewBox="0 0 13 12" className="h-3 w-[13px]" aria-hidden="true">
      {[0, 1, 2].map((bar) => (
        <rect
          key={bar}
          x={bar * 5}
          y={8 - bar * 4}
          width="3"
          height={4 + bar * 4}
          className={bar < FILLED[priority] ? 'fill-ink' : 'fill-line'}
        />
      ))}
    </svg>
    <span className="sr-only">Priorität</span>
    {PRIORITY_LABEL[priority]}
  </span>
);
