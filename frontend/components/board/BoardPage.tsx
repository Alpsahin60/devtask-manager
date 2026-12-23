'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { useSearchParams } from 'next/navigation';
import type { Task, TaskInput, TaskStatus } from '@/types';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Empty, Loading, LoadError } from '@/components/ui/States';
import { useAuth } from '@/hooks/useAuth';
import { useResource } from '@/hooks/useResource';
import { useToast } from '@/hooks/useToast';
import { useToday } from '@/hooks/useToday';
import { useUndoableDelete } from '@/hooks/useUndoableDelete';
import { messageOf } from '@/lib/errors';
import {
  filterTasks,
  isFiltered,
  STATUSES,
  STATUS_LABEL,
  tasksInColumn,
  viewFromParams,
  viewToParams,
  type BoardView,
} from '@/lib/tasks';
import { ActiveSprint } from './ActiveSprint';
import { BoardColumn } from './BoardColumn';
import { BoardToolbar } from './BoardToolbar';
import { announcementsFor, columnByColumn, findColumn, INSTRUCTIONS } from './dragAndDrop';
import { DraggedCard } from './TaskCard';
import { TaskDialog } from './TaskDialog';

export const BoardPage = () => {
  const { api } = useAuth();
  const { show } = useToast();
  const today = useToday();
  const { state, retry, change } = useResource(api.tasks.list);
  const sprints = useResource(api.sprints.list);

  const params = useSearchParams();
  const [view, setView] = useState<BoardView>(() => viewFromParams(new URLSearchParams(params)));
  const urlTimer = useRef<number | undefined>(undefined);
  const [mobileColumn, setMobileColumn] = useState<TaskStatus>('todo');
  const [openTask, setOpenTask] = useState<Task | 'new' | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const deletion = useUndoableDelete(api.tasks.remove);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: columnByColumn })
  );

  const tasks = useMemo(
    () => (state.status === 'ready' ? state.data.filter((task) => !deletion.hidden.has(task._id)) : []),
    [state, deletion.hidden]
  );
  const visible = useMemo(() => filterTasks(tasks, view, today), [tasks, view, today]);
  const activeSprint =
    sprints.state.status === 'ready'
      ? sprints.state.data.find((sprint) => sprint.status === 'active')
      : undefined;

  // The address keeps the filters over a reload. Delayed, because browsers
  // limit how often a page may change it.
  const changeView = (next: BoardView) => {
    setView(next);
    window.clearTimeout(urlTimer.current);
    urlTimer.current = window.setTimeout(() => {
      const query = viewToParams(next);
      window.history.replaceState(null, '', query ? `?${query}` : window.location.pathname);
    }, 300);
  };

  const replace = useCallback(
    (task: Task) => change((list) => list.map((other) => (other._id === task._id ? task : other))),
    [change]
  );

  const create = async (input: TaskInput) => {
    const task = await api.tasks.create(input);
    change((list) => [task, ...list]);
  };

  const move = async (task: Task, status: TaskStatus) => {
    replace({ ...task, status, updatedAt: new Date().toISOString() });
    try {
      replace(await api.tasks.update(task._id, { status }));
    } catch (error) {
      replace(task);
      show({ message: `«${task.title}» wurde nicht verschoben. ${messageOf(error)}`, tone: 'error' });
    }
  };

  const moveByMenu = (task: Task, status: TaskStatus) => {
    move(task, status);
    show({
      message: `Nach «${STATUS_LABEL[status]}» verschoben.`,
      action: { label: 'Rückgängig', run: () => move({ ...task, status }, task.status) },
    });
    // The card now sits in another column, which phones do not show.
    requestAnimationFrame(() => {
      const menu = document.getElementById(`menu-${task._id}`);
      (menu?.offsetParent ? menu : document.getElementById(`spalte-${task.status}`))?.focus();
    });
  };

  const remove = (task: Task) => {
    setOpenTask(null);
    deletion.remove(task._id, `«${task.title}» gelöscht.`);
    requestAnimationFrame(() => document.getElementById(`spalte-${task.status}`)?.focus());
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setDraggedId(null);
    const task = tasks.find((candidate) => candidate._id === active.id);
    if (task && over && task.status !== over.id) move(task, over.id as TaskStatus);
  };

  const titleOf = (id: string | number) => tasks.find((task) => task._id === id)?.title ?? 'Aufgabe';
  const draggedTask = tasks.find((task) => task._id === draggedId);

  if (state.status === 'loading') return <Loading label="Aufgaben werden geladen …" />;
  if (state.status === 'error') return <LoadError message={state.message} onRetry={retry} />;

  return (
    <div className="flex flex-col gap-5">
      <h1 className="sr-only">Board</h1>
      {activeSprint && <ActiveSprint sprint={activeSprint} tasks={tasks} today={today} />}

      {tasks.length === 0 ? (
        <Empty
          title="Noch keine Aufgaben"
          action={
            <Button variant="primary" onClick={() => setOpenTask('new')}>
              <Icon name="plus" />
              Erste Aufgabe anlegen
            </Button>
          }
        >
          Schreib auf, was ansteht. Danach ziehst du die Aufgaben von «Offen» über «In Arbeit» nach
          «Erledigt».
        </Empty>
      ) : (
        <>
          <BoardToolbar view={view} onChange={changeView} onCreate={() => setOpenTask('new')} />

          <div
            role="group"
            aria-label="Spalte wählen"
            className="grid grid-cols-3 gap-0.5 rounded-md bg-sunken p-1 md:hidden"
          >
            {STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={mobileColumn === status}
                onClick={() => setMobileColumn(status)}
                className="h-10 rounded font-semibold text-muted aria-pressed:bg-surface aria-pressed:text-ink"
              >
                {STATUS_LABEL[status]}{' '}
                <span className="font-normal">{visible.filter((task) => task.status === status).length}</span>
              </button>
            ))}
          </div>

          <DndContext
            id="board"
            sensors={sensors}
            collisionDetection={findColumn}
            accessibility={{
              announcements: announcementsFor(titleOf),
              screenReaderInstructions: INSTRUCTIONS,
            }}
            onDragStart={({ active }) => setDraggedId(String(active.id))}
            onDragEnd={handleDragEnd}
            onDragCancel={() => setDraggedId(null)}
          >
            <div className="grid items-start gap-3 md:grid-cols-3 md:items-stretch">
              {STATUSES.map((status) => (
                <BoardColumn
                  key={status}
                  status={status}
                  tasks={tasksInColumn(visible, status, view.sort)}
                  today={today}
                  isFiltered={isFiltered(view)}
                  isShownOnMobile={mobileColumn === status}
                  onOpen={setOpenTask}
                  onMove={moveByMenu}
                  onDelete={remove}
                  onAdd={(title, column) => create({ title, status: column, priority: 'medium' })}
                />
              ))}
            </div>
            <DragOverlay dropAnimation={null}>
              {draggedTask && <DraggedCard task={draggedTask} today={today} />}
            </DragOverlay>
          </DndContext>
        </>
      )}

      {openTask && (
        <TaskDialog
          task={openTask === 'new' ? undefined : openTask}
          onClose={() => setOpenTask(null)}
          onDelete={openTask === 'new' ? undefined : () => remove(openTask)}
          onSave={async (input) => {
            if (openTask === 'new') await create(input);
            else replace(await api.tasks.update(openTask._id, input));
          }}
        />
      )}
    </div>
  );
};
