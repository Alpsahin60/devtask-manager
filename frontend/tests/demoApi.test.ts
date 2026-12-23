import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DataApi, Sprint, Task } from '@/types';
import { createDemoApi } from '../lib/demoApi.ts';

const refuse = () => Promise.reject(new Error('The demo must not write to the server'));

const sprint = (id: string, status: Sprint['status']): Sprint => ({
  _id: id,
  name: id,
  startDate: '2026-12-14T00:00:00.000Z',
  endDate: '2026-12-27T00:00:00.000Z',
  status,
});

const createSource = (listTasks: () => Promise<Task[]> = async () => []): DataApi => ({
  tasks: { list: listTasks, create: refuse, update: refuse, remove: refuse },
  sprints: {
    list: async () => [sprint('laufend', 'active'), sprint('geplant', 'planned')],
    get: refuse,
    create: refuse,
    update: refuse,
    remove: refuse,
  },
  standups: { list: async () => [], save: refuse },
  retro: { list: async () => [], create: refuse, update: refuse, remove: refuse },
});

test('changes stay in the demo and are visible on the next read', async () => {
  const api = createDemoApi(createSource());
  const task = await api.tasks.create({ title: 'Neu', status: 'todo', priority: 'low' });
  await api.tasks.update(task._id, { status: 'done' });
  assert.deepEqual(
    (await api.tasks.list()).map(({ title, status }) => [title, status]),
    [['Neu', 'done']]
  );
  await api.tasks.remove(task._id);
  assert.deepEqual(await api.tasks.list(), []);
});

test('keeps the rule of one active sprint', async () => {
  const api = createDemoApi(createSource());
  await assert.rejects(api.sprints.update('geplant', { status: 'active' }), { status: 409 });
  await api.sprints.update('laufend', { status: 'completed' });
  assert.equal((await api.sprints.update('geplant', { status: 'active' })).status, 'active');
});

test('a second standup for the same day replaces the first', async () => {
  const api = createDemoApi(createSource());
  const input = { date: '2026-12-15T00:00:00.000Z', yesterday: '', today: 'A', blockers: '' };
  await api.standups.save('laufend', input);
  await api.standups.save('laufend', { ...input, today: 'B' });
  assert.deepEqual(
    (await api.standups.list('laufend')).map(({ today }) => today),
    ['B']
  );
});

test('a failed first load can be repeated', async () => {
  let isDown = true;
  const api = createDemoApi(createSource(async () => (isDown ? refuse() : [])));
  await assert.rejects(api.tasks.list());
  isDown = false;
  assert.deepEqual(await api.tasks.list(), []);
});
