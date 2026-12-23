'use client';

import { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import type { Task, TaskStatus } from '@/types';
import type { Day } from '@/lib/dates';
import { STATUS_LABEL } from '@/lib/tasks';
import { QuickAdd } from './QuickAdd';
import { TaskCard, type TaskActions } from './TaskCard';

const EMPTY_TEXT: Record<TaskStatus, string> = {
  todo: 'Nichts offen.',
  'in-progress': 'Gerade nichts in Arbeit.',
  done: 'Noch nichts erledigt.',
};

// Finished tasks pile up over the months.
const PAGE = 20;

interface BoardColumnProps extends TaskActions {
  status: TaskStatus;
  tasks: Task[];
  today: Day;
  isFiltered: boolean;
  /** Small screens show one column at a time. */
  isShownOnMobile: boolean;
  onAdd: (title: string, status: TaskStatus) => Promise<void>;
}

export const BoardColumn = ({
  status,
  tasks,
  today,
  isFiltered,
  isShownOnMobile,
  onAdd,
  ...actions
}: BoardColumnProps) => {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const [limit, setLimit] = useState(PAGE);
  const label = STATUS_LABEL[status];
  const hiddenCount = tasks.length - limit;

  return (
    <section
      ref={setNodeRef}
      aria-labelledby={`spalte-${status}`}
      className={`${isShownOnMobile ? 'flex' : 'hidden'} min-w-0 flex-col rounded-md bg-sunken p-2 md:flex md:min-h-[24rem] ${
        isOver ? 'outline outline-2 outline-accent' : ''
      }`}
    >
      <h2
        id={`spalte-${status}`}
        tabIndex={-1}
        className="flex items-baseline gap-2 px-3 max-md:sr-only pb-2 pt-1 text-lg font-bold outline-none"
      >
        {label}
        <span className="font-normal text-muted">
          {tasks.length}
          <span className="sr-only"> {tasks.length === 1 ? 'Aufgabe' : 'Aufgaben'}</span>
        </span>
      </h2>
      {tasks.length === 0 ? (
        <p className="px-3 pb-3 text-muted">{isFiltered ? 'Kein Treffer.' : EMPTY_TEXT[status]}</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {tasks.slice(0, limit).map((task) => (
            <TaskCard key={task._id} task={task} today={today} {...actions} />
          ))}
        </ul>
      )}
      {hiddenCount > 0 && (
        <button
          type="button"
          className="mt-2 h-10 rounded px-3 text-left text-muted hover:bg-surface hover:text-ink"
          onClick={() => setLimit(limit + PAGE)}
        >
          {hiddenCount === 1 ? '1 weitere' : `${Math.min(hiddenCount, PAGE)} weitere`} anzeigen
        </button>
      )}
      <div className="mt-1.5">
        <QuickAdd columnLabel={label} onAdd={(title) => onAdd(title, status)} />
      </div>
    </section>
  );
};
