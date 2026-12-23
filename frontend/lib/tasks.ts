import type { Task, TaskPriority, TaskStatus } from '@/types';
import { dayOf, daysBetween, type Day } from './dates.ts';

export const STATUSES: TaskStatus[] = ['todo', 'in-progress', 'done'];

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'Offen',
  'in-progress': 'In Arbeit',
  done: 'Erledigt',
};

export const PRIORITIES: TaskPriority[] = ['high', 'medium', 'low'];

export const PRIORITY_LABEL: Record<TaskPriority, string> = {
  high: 'Hoch',
  medium: 'Mittel',
  low: 'Niedrig',
};

export const DUE_FILTERS = {
  overdue: 'Überfällig',
  today: 'Heute',
  week: 'Nächste 7 Tage',
  none: 'Ohne Termin',
} as const;

export const SORTS = {
  due: 'Nach Termin',
  priority: 'Nach Priorität',
  newest: 'Neueste zuerst',
} as const;

export type DueFilter = keyof typeof DUE_FILTERS;
export type Sort = keyof typeof SORTS;

export interface BoardView {
  query: string;
  priority: TaskPriority | null;
  due: DueFilter | null;
  sort: Sort;
}

export const EMPTY_VIEW: BoardView = { query: '', priority: null, due: null, sort: 'due' };

export const isFiltered = (view: BoardView): boolean =>
  view.query.trim() !== '' || view.priority !== null || view.due !== null;

export const isOverdue = (task: Task, today: Day): boolean =>
  task.status !== 'done' && !!task.deadline && dayOf(task.deadline) < today;

const matchesDue = (task: Task, due: DueFilter, today: Day): boolean => {
  if (due === 'none') return !task.deadline;
  if (!task.deadline || task.status === 'done') return false;
  const distance = daysBetween(today, dayOf(task.deadline));
  if (due === 'overdue') return distance < 0;
  if (due === 'today') return distance === 0;
  return distance >= 0 && distance <= 7;
};

export const filterTasks = (tasks: Task[], view: BoardView, today: Day): Task[] => {
  const words = view.query.toLocaleLowerCase('de').split(/\s+/).filter(Boolean);
  return tasks.filter((task) => {
    const text = `${task.title} ${task.description ?? ''}`.toLocaleLowerCase('de');
    return (
      words.every((word) => text.includes(word)) &&
      (!view.priority || task.priority === view.priority) &&
      (!view.due || matchesDue(task, view.due, today))
    );
  });
};

const byNewest = (a: Task, b: Task) => b.createdAt.localeCompare(a.createdAt);
const byPriority = (a: Task, b: Task) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority);
const byDue = (a: Task, b: Task) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999');

export const tasksInColumn = (tasks: Task[], status: TaskStatus, sort: Sort): Task[] => {
  const column = tasks.filter((task) => task.status === status);
  // Finished work is looked up by when it was finished, whatever the sorting.
  if (status === 'done') return column.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (sort === 'newest') return column.sort(byNewest);
  if (sort === 'priority') return column.sort((a, b) => byPriority(a, b) || byDue(a, b) || byNewest(a, b));
  return column.sort((a, b) => byDue(a, b) || byPriority(a, b) || byNewest(a, b));
};

const pick = <T extends string>(value: string | null, allowed: readonly T[]): T | null =>
  allowed.find((entry) => entry === value) ?? null;

export const viewFromParams = (params: URLSearchParams): BoardView => ({
  query: params.get('suche') ?? '',
  priority: pick(params.get('prioritaet'), PRIORITIES),
  due: pick(params.get('termin'), Object.keys(DUE_FILTERS) as DueFilter[]),
  sort: pick(params.get('sortierung'), Object.keys(SORTS) as Sort[]) ?? EMPTY_VIEW.sort,
});

export const viewToParams = (view: BoardView): string => {
  const params = new URLSearchParams();
  if (view.query.trim()) params.set('suche', view.query.trim());
  if (view.priority) params.set('prioritaet', view.priority);
  if (view.due) params.set('termin', view.due);
  if (view.sort !== EMPTY_VIEW.sort) params.set('sortierung', view.sort);
  return params.toString();
};
