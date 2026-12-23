import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Task } from '@/types';
import {
  EMPTY_VIEW,
  filterTasks,
  isOverdue,
  tasksInColumn,
  viewFromParams,
  viewToParams,
  type BoardView,
} from '../lib/tasks.ts';

const today = '2026-12-23';

const task = (title: string, fields: Partial<Task> = {}): Task => ({
  _id: title,
  title,
  status: 'todo',
  priority: 'medium',
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
  ...fields,
});

const due = (day: string) => `${day}T00:00:00.000Z`;
const titles = (tasks: Task[]) => tasks.map(({ title }) => title);

test('a task is overdue only after its day and only while it is open', () => {
  assert.equal(isOverdue(task('a', { deadline: due(today) }), today), false);
  assert.equal(isOverdue(task('a', { deadline: due('2026-12-22') }), today), true);
  assert.equal(isOverdue(task('a', { deadline: due('2026-12-22'), status: 'done' }), today), false);
  assert.equal(isOverdue(task('a', { deadline: null }), today), false);
});

test('search needs every word, in the title or the description', () => {
  const tasks = [task('Übersicht bauen', { description: 'mit Filter' }), task('Filter testen')];
  const find = (query: string) => titles(filterTasks(tasks, { ...EMPTY_VIEW, query }, today));
  assert.deepEqual(find('FILTER'), ['Übersicht bauen', 'Filter testen']);
  assert.deepEqual(find('übersicht filter'), ['Übersicht bauen']);
  assert.deepEqual(find('  '), ['Übersicht bauen', 'Filter testen']);
});

test('deadline filters', () => {
  const tasks = [
    task('spät', { deadline: due('2026-12-20') }),
    task('heute', { deadline: due(today) }),
    task('bald', { deadline: due('2026-12-30') }),
    task('fern', { deadline: due('2026-12-31') }),
    task('offen'),
  ];
  const find = (value: BoardView['due']) => titles(filterTasks(tasks, { ...EMPTY_VIEW, due: value }, today));
  assert.deepEqual(find('overdue'), ['spät']);
  assert.deepEqual(find('today'), ['heute']);
  assert.deepEqual(find('week'), ['heute', 'bald']);
  assert.deepEqual(find('none'), ['offen']);
});

test('sorts open work by deadline and finished work by completion', () => {
  const open = [
    task('ohne Termin', { priority: 'high' }),
    task('später', { deadline: due('2026-12-30') }),
    task('zuerst', { deadline: due('2026-12-24') }),
  ];
  assert.deepEqual(titles(tasksInColumn(open, 'todo', 'due')), ['zuerst', 'später', 'ohne Termin']);
  assert.deepEqual(titles(tasksInColumn(open, 'todo', 'priority')), ['ohne Termin', 'zuerst', 'später']);

  const done = [
    task('gestern', { status: 'done', updatedAt: '2026-12-22T10:00:00.000Z' }),
    task('eben', { status: 'done', updatedAt: '2026-12-23T10:00:00.000Z' }),
  ];
  assert.deepEqual(titles(tasksInColumn(done, 'done', 'due')), ['eben', 'gestern']);
});

test('the address keeps the view and ignores unknown values', () => {
  const view: BoardView = { query: 'a & b', priority: 'low', due: 'week', sort: 'newest' };
  assert.deepEqual(viewFromParams(new URLSearchParams(viewToParams(view))), view);
  assert.equal(viewToParams(EMPTY_VIEW), '');
  assert.deepEqual(
    viewFromParams(new URLSearchParams('prioritaet=x&termin=toString&sortierung=')),
    EMPTY_VIEW
  );
});
