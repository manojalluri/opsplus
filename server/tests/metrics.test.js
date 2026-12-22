import assert from 'node:assert/strict';
import { test } from 'node:test';
import { averageMinutes, dailyHealth, uptimePercent } from '../src/utils/metrics.js';
import { canTransition } from '../src/utils/workflow.js';

const now = new Date('2026-03-10T12:00:00Z');
const incident = (severity, start, end) => ({
  severity,
  startedAt: new Date(start),
  resolvedAt: end ? new Date(end) : null,
});

test('averageMinutes ignores unfinished incidents', () => {
  const list = [
    incident('SEV1', '2026-03-01T00:00:00Z', '2026-03-01T01:00:00Z'),
    incident('SEV1', '2026-03-02T00:00:00Z'),
  ];
  assert.equal(averageMinutes(list, 'resolvedAt'), 60);
  assert.equal(averageMinutes([], 'resolvedAt'), null);
});

test('dailyHealth keeps the worst severity for each day', () => {
  const days = dailyHealth(
    [
      incident('SEV3', '2026-03-09T10:00:00Z', '2026-03-09T11:00:00Z'),
      incident('SEV1', '2026-03-09T23:00:00Z', '2026-03-10T01:00:00Z'),
    ],
    now,
    3,
  );
  assert.deepEqual(
    days.map((day) => day.severity),
    [null, 'SEV1', 'SEV1'],
  );
});

test('uptimePercent merges overlaps and ignores SEV3', () => {
  const list = [
    incident('SEV1', '2026-03-09T00:00:00Z', '2026-03-09T02:00:00Z'),
    incident('SEV2', '2026-03-09T01:00:00Z', '2026-03-09T03:00:00Z'),
    incident('SEV3', '2026-03-09T05:00:00Z', '2026-03-09T09:00:00Z'),
  ];
  // 3 hours down out of 10 days
  assert.equal(uptimePercent(list, now, 10), 98.75);
});

test('workflow allows reopening but not skipping back from resolved', () => {
  assert.equal(canTransition('investigating', 'resolved'), true);
  assert.equal(canTransition('resolved', 'investigating'), true);
  assert.equal(canTransition('resolved', 'monitoring'), false);
  assert.equal(canTransition('monitoring', 'monitoring'), false);
});
