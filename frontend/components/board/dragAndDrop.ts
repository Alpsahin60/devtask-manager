import {
  closestCenter,
  pointerWithin,
  type Announcements,
  type CollisionDetection,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core';
import type { TaskStatus } from '@/types';
import { STATUSES, STATUS_LABEL } from '@/lib/tasks';

/** The column under the pointer, or the nearest one when moving by keyboard. */
export const findColumn: CollisionDetection = (args) =>
  args.pointerCoordinates ? pointerWithin(args) : closestCenter(args);

/** Arrow keys go from column to column instead of a few pixels at a time. */
export const columnByColumn: KeyboardCoordinateGetter = (event, { context, currentCoordinates }) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.code];
  if (!step) return undefined;
  event.preventDefault();

  const column = (context.over?.id ?? context.active?.data.current?.status) as TaskStatus;
  const target = STATUSES[STATUSES.indexOf(column) + step];
  const rect = target && context.droppableRects.get(target);
  const card = context.collisionRect;
  if (!rect || !card) return undefined;

  return {
    x: currentCoordinates.x + (rect.left + 8 - card.left),
    y: currentCoordinates.y + (rect.top + 48 - card.top),
  };
};

export const INSTRUCTIONS = {
  draggable:
    'Leertaste oder Enter nimmt die Aufgabe auf. Mit Pfeil links und rechts wählst du die Spalte, mit Leertaste oder Enter legst du sie ab. Escape bricht ab.',
};

const columnName = (id: string | number) => STATUS_LABEL[id as TaskStatus];

export const announcementsFor = (titleOf: (id: string | number) => string): Announcements => ({
  onDragStart: ({ active }) => `«${titleOf(active.id)}» aufgenommen.`,
  // Follows the start at once and replaces it, so it has to say both.
  onDragOver: ({ active, over }) => {
    if (!over) return undefined;
    const isOrigin = over.id === active.data.current?.status;
    const place = isOrigin ? 'aufgenommen, noch in der Spalte' : 'ist über der Spalte';
    return `«${titleOf(active.id)}» ${place} ${columnName(over.id)}.`;
  },
  onDragEnd: ({ active, over }) =>
    over
      ? `«${titleOf(active.id)}» liegt jetzt in der Spalte ${columnName(over.id)}.`
      : `«${titleOf(active.id)}» nicht verschoben.`,
  onDragCancel: ({ active }) => `Verschieben abgebrochen. «${titleOf(active.id)}» bleibt, wo es war.`,
});
