import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canReportIssue, destinations, dialogFor } from '../src/issueActions.js';

const qa = { role: 'qa_tester', userId: 'qa' };
const admin = { role: 'admin', userId: 'admin' };
const dev = { role: 'developer', userId: 'dev' };

test('only admins and developers can report in an active project', () => {
  assert.equal(canReportIssue(qa.role, false), false);
  assert.equal(canReportIssue(undefined, false), false);
  assert.equal(canReportIssue(admin.role, false), true);
  assert.equal(canReportIssue(dev.role, false), true);
  assert.equal(canReportIssue(admin.role, true), false);
});
test('closing an open issue requires an admin disposition', () => {
  const issue = { status: 'open', assignee: { _id: dev.userId } };
  assert.deepEqual(destinations(issue, admin), ['in_progress', 'closed']);
  assert.deepEqual(destinations(issue, dev), ['in_progress']);
  assert.deepEqual(destinations(issue, qa), []);
  assert.deepEqual(destinations(issue, { ...admin, archived: true }), []);
  assert.equal(dialogFor('open', 'closed'), 'disposition');
  assert.equal(dialogFor('resolved', 'closed'), null);
});
test('both QA stages request rejection evidence on reopening', () => {
  for (const status of ['testing', 'resolved']) {
    const issue = { status, fixedBy: admin.userId };
    assert.ok(destinations(issue, qa).includes('in_progress'));
    assert.deepEqual(destinations(issue, admin), ['in_progress']);
    assert.deepEqual(destinations(issue, dev), []);
    assert.equal(dialogFor(status, 'in_progress'), 'reject');
  }
  assert.equal(dialogFor('open', 'in_progress'), null);
  assert.equal(dialogFor('testing', 'resolved'), 'verify');
  assert.equal(dialogFor('in_progress', 'ready_for_qa'), 'fix');
});
