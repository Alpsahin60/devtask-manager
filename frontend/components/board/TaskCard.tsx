'use client';

import { useDraggable } from '@dnd-kit/core';
import type { Task, TaskStatus } from '@/types';
import { Icon } from '@/components/ui/Icon';
import { Menu } from '@/components/ui/Menu';
import { dayOf, formatDue, type Day } from '@/lib/dates';
import { isOverdue, STATUSES, STATUS_LABEL } from '@/lib/tasks';
import { PriorityMark } from './PriorityMark';

const DueDate = ({ task, today }: { task: Task; today: Day }) => {
  if (!task.deadline) return null;
  const day = dayOf(task.deadline);
  const isOpen = task.status !== 'done';
  const text = formatDue(day, today);

  if (isOpen && day === today) {
    return <span className="rounded-sm bg-today px-1.5 font-semibold text-on-today">{text}</span>;
  }
  if (isOverdue(task, today)) {
    return <span className="font-semibold text-danger">überfällig, {text}</span>;
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon name="calendar" className="h-3.5 w-3.5" />
      <span className="sr-only">Fällig</span>
      {text}
    </span>
  );
};

const CardText = ({ task, today, children }: { task: Task; today: Day; children: React.ReactNode }) => (
  <div className="min-w-0 flex-1 py-2.5 pl-3">
    <h3 className="font-semibold leading-snug [overflow-wrap:anywhere]">{children}</h3>
    {task.description && (
      <p className="mt-0.5 line-clamp-2 text-sm text-muted [overflow-wrap:anywhere]">{task.description}</p>
    )}
    <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
      <PriorityMark priority={task.priority} />
      <DueDate task={task} today={today} />
    </p>
  </div>
);

const CARD = 'flex rounded bg-surface';

/** The copy that follows the pointer. */
export const DraggedCard = ({ task, today }: { task: Task; today: Day }) => (
  <div className={`${CARD} cursor-grabbing shadow-overlay`}>
    <CardText task={task} today={today}>
      {task.title}
    </CardText>
    <span className="w-9" />
  </div>
);

export interface TaskActions {
  onOpen: (task: Task) => void;
  onMove: (task: Task, status: TaskStatus) => void;
  onDelete: (task: Task) => void;
}

interface TaskCardProps extends TaskActions {
  task: Task;
  today: Day;
}

export const TaskCard = ({ task, today, onOpen, onMove, onDelete }: TaskCardProps) => {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: task._id,
    data: { status: task.status },
    attributes: { roleDescription: 'verschiebbare Aufgabe' },
  });
  // The mouse may grab the card anywhere, the keyboard needs one clear handle.
  const { onKeyDown, ...pointerListeners } = listeners ?? {};

  return (
    <li
      ref={setNodeRef}
      {...pointerListeners}
      className={`${CARD} group relative border border-line hover:border-edge has-[[aria-expanded=true]]:z-10 ${
        isDragging ? 'opacity-40' : ''
      }`}
    >
      <CardText task={task} today={today}>
        <button
          type="button"
          onClick={() => onOpen(task)}
          className="text-left after:absolute after:inset-0 after:rounded focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-accent"
        >
          {task.title}
        </button>
      </CardText>
      <div className="relative z-[1] flex flex-col p-0.5">
        <Menu
          buttonId={`menu-${task._id}`}
          label={`Aktionen für ${task.title}`}
          groups={[
            STATUSES.filter((status) => status !== task.status).map((status) => ({
              label: `Nach «${STATUS_LABEL[status]}» verschieben`,
              onSelect: () => onMove(task, status),
            })),
            [
              { label: 'Bearbeiten', onSelect: () => onOpen(task) },
              { label: 'Löschen', onSelect: () => onDelete(task), isDanger: true },
            ],
          ]}
        />
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          onKeyDown={onKeyDown as React.KeyboardEventHandler | undefined}
          aria-label={`${task.title} verschieben`}
          className="hidden h-7 w-9 cursor-grab place-items-center rounded text-edge hover:text-ink group-hover:text-muted md:grid"
        >
          <Icon name="grip" />
        </button>
      </div>
    </li>
  );
};
