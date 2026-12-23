import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, daysBetween, eachDay, formatDue, localDay, sprintProgress } from '../lib/dates.ts';

test('takes the day from the local clock, not from UTC', () => {
  assert.equal(localDay(new Date(2026, 11, 24, 0, 30)), '2026-12-24');
  assert.equal(localDay(new Date(2026, 11, 24, 23, 30)), '2026-12-24');
});

test('counts across months, years and the change to summer time', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-03-01', -1), '2028-02-29');
  assert.equal(daysBetween('2027-03-27', '2027-03-29'), 2);
  assert.deepEqual(eachDay('2026-12-30', '2027-01-01'), ['2026-12-30', '2026-12-31', '2027-01-01']);
});

test('names close deadlines the way one would say them', () => {
  const today = '2026-12-23';
  assert.equal(formatDue('2026-12-23', today), 'heute');
  assert.equal(formatDue('2026-12-24', today), 'morgen');
  assert.equal(formatDue('2026-12-22', today), 'gestern');
  assert.equal(formatDue('2026-12-26', today), 'Samstag');
  assert.match(formatDue('2026-12-30', today), /^30\. Dez/);
  assert.match(formatDue('2027-01-14', today), /2027$/);
});

test('counts the last day of a sprint as part of it', () => {
  const progress = (today: string) => sprintProgress('2026-12-14', '2026-12-27', today).text;
  assert.equal(progress('2026-12-13'), 'Beginnt in 1 Tag');
  assert.equal(progress('2026-12-14'), 'Tag 1 von 14, noch 13 Tage');
  assert.equal(progress('2026-12-26'), 'Tag 13 von 14, noch 1 Tag');
  assert.equal(progress('2026-12-27'), 'Tag 14 von 14, endet heute');
  assert.equal(progress('2026-12-29'), 'Seit 2 Tagen über dem Enddatum');
});
