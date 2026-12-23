import type { DataApi, RetroItem, Sprint, StandupEntry, Task } from '@/types';
import { AppError, describeError } from './errors.ts';

/**
 * Lets visitors try everything without changing the shared demo account. Data
 * is read from the server once, after that all changes stay in this tab. The
 * server refuses writes from the demo account anyway.
 */
export const createDemoApi = (source: DataApi): DataApi => {
  let tasks: Promise<Task[]> | undefined;
  let sprints: Promise<Sprint[]> | undefined;
  const standups = new Map<string, Promise<StandupEntry[]>>();
  const retro = new Map<string, Promise<RetroItem[]>>();

  // A failed first load must not stick, or "try again" would never work.
  const keep = <T>(loading: Promise<T[]>, forget: () => void): Promise<T[]> => {
    loading.catch(forget);
    return loading;
  };
  const allTasks = () => (tasks ??= keep(source.tasks.list(), () => (tasks = undefined)));
  const allSprints = () => (sprints ??= keep(source.sprints.list(), () => (sprints = undefined)));
  const perSprint = <T>(
    store: Map<string, Promise<T[]>>,
    id: string,
    load: (id: string) => Promise<T[]>
  ): Promise<T[]> => {
    const known = store.get(id);
    if (known) return known;
    const loading = keep(load(id), () => store.delete(id));
    store.set(id, loading);
    return loading;
  };
  const standupsOf = (id: string) => perSprint(standups, id, source.standups.list);
  const retroOf = (id: string) => perSprint(retro, id, source.retro.list);

  const stamp = () => {
    const now = new Date().toISOString();
    return { _id: crypto.randomUUID(), createdAt: now, updatedAt: now };
  };
  const find = <T extends { _id: string }>(list: T[], id: string, missing: string): T => {
    const entry = list.find((candidate) => candidate._id === id);
    if (!entry) throw new AppError(describeError(404, missing), 404);
    return entry;
  };
  const change = <T extends { _id: string }>(list: T[], entry: T, changes: Partial<T>): T => {
    const changed = { ...entry, ...changes };
    list.splice(list.indexOf(entry), 1, changed);
    return changed;
  };
  const drop = <T extends { _id: string }>(list: T[], id: string) => {
    const index = list.findIndex((entry) => entry._id === id);
    if (index >= 0) list.splice(index, 1);
  };

  return {
    tasks: {
      list: async () => [...(await allTasks())],
      create: async (input) => {
        const task = { ...stamp(), ...input };
        (await allTasks()).unshift(task);
        return task;
      },
      update: async (id, changes) => {
        const list = await allTasks();
        const updatedAt = new Date().toISOString();
        return change(list, find(list, id, 'Task not found'), { ...changes, updatedAt });
      },
      remove: async (id) => drop(await allTasks(), id),
    },
    sprints: {
      list: async () => [...(await allSprints())],
      get: async (id) => find(await allSprints(), id, 'Sprint not found'),
      create: async (input) => {
        const sprint: Sprint = { ...stamp(), ...input, status: 'planned' };
        (await allSprints()).unshift(sprint);
        standups.set(sprint._id, Promise.resolve([]));
        retro.set(sprint._id, Promise.resolve([]));
        return sprint;
      },
      update: async (id, changes) => {
        const list = await allSprints();
        const sprint = find(list, id, 'Sprint not found');
        if (changes.status === 'active' && list.some((s) => s.status === 'active' && s !== sprint)) {
          throw new AppError(describeError(409, 'Another sprint is already active'), 409);
        }
        return change(list, sprint, changes);
      },
      remove: async (id) => drop(await allSprints(), id),
    },
    standups: {
      list: async (sprintId) => [...(await standupsOf(sprintId))],
      save: async (sprintId, input) => {
        const list = await standupsOf(sprintId);
        const known = list.find((entry) => entry.date === input.date);
        if (known) return change(list, known, input);
        const entry = { ...stamp(), sprintId, ...input };
        list.push(entry);
        return entry;
      },
    },
    retro: {
      list: async (sprintId) => [...(await retroOf(sprintId))],
      create: async (sprintId, input) => {
        const item = { ...stamp(), sprintId, ...input };
        (await retroOf(sprintId)).unshift(item);
        return item;
      },
      update: async (sprintId, id, changes) => {
        const list = await retroOf(sprintId);
        const item = find(list, id, 'Retro item not found');
        return change<RetroItem>(list, item, changes);
      },
      remove: async (sprintId, id) => drop(await retroOf(sprintId), id),
    },
  };
};
