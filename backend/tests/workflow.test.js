import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';

test('isolated MongoDB project, QA and release workflow', { timeout: 30000 }, async (t) => {
  process.env.JWT_SECRET = randomUUID();
  const db = 'resolvo_test_' + randomUUID().replaceAll('-', '');
  t.after(async () => {
    try {
      if (mongoose.connection.name === db && mongoose.connection.readyState === 1) {
        await mongoose.connection.dropDatabase();
      }
    } finally {
      await mongoose.disconnect();
    }
  });
  await mongoose.connect('mongodb://127.0.0.1:27017/' + db, { serverSelectionTimeoutMS: 4000 });
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  const client = request(createApp());
  function as(token) {
    return async (method, path, body, expected = 200) => {
      const req = client[method]('/api/v1' + path);
      if (token) req.set('Authorization', 'Bearer ' + token);
      const res = await req.send(body);
      assert.equal(res.status, expected, method + ' ' + path + ' ' + res.body.message);
      return res.body.data;
    };
  }
  const guest = as();
  const password = randomUUID() + 'Az1!';
  const account = name => ({ name, email: name + '@example.org', password });
  const register = name => guest('post', '/auth/register', account(name), 201);
  const owner = await register('owner');
  const developer = await register('developer');
  const tester = await register('tester');
  const admin = as(owner.token), dev = as(developer.token), qa = as(tester.token);
  assert.notEqual((await User.findById(owner.user.id).select('+passwordHash')).passwordHash, password);
  await guest('post', '/auth/login', { ...account('owner'), password: 'wrong' }, 401);
  await guest('post', '/auth/login', account('owner'));
  assert.equal((await admin('get', '/auth/me')).user.id, owner.user.id);
  const project = await admin('post', '/projects', { name: 'Checkout' }, 201);
  const path = '/projects/' + project._id;
  await dev('get', path, undefined, 404);
  await admin('patch', path, { modules: ['Payments'] });
  assert.deepEqual((await admin('get', path)).modules, ['Payments']);
  await admin('patch', path, { modules: { $ne: null } }, 400);
  await admin('post', path + '/members', { email: developer.user.email, role: 'developer' });
  await admin('post', path + '/members', { email: tester.user.email, role: 'qa_tester' });
  await dev('post', path + '/members', {}, 403);
  assert.equal((await qa('get', path + '/team')).members.length, 3);
  const release = await admin('post', path + '/releases', { version: '1.0', coverage: 100, ciPassed: true }, 201);
  const rel = path + '/releases/' + release._id;
  const readiness = async () => (await admin('get', rel + '/readiness')).readiness;
  assert.equal((await readiness()).status, 'insufficient_data');
  const issues = path + '/issues';
  const report = { title: 'Checkout fails', description: 'Payment error', severity: 'critical', release: release._id };
  const issue = await admin('post', issues, report, 201);
  const item = issues + '/' + issue._id;
  assert.equal((await readiness()).status, 'blocked');
  await qa('post', issues, report, 403);
  const other = '/projects/' + (await admin('post', '/projects', { name: 'Other' }, 201))._id + '/issues';
  await admin('get', other + '/' + issue._id, undefined, 404);
  await admin('post', other, report, 400);
  const separate = await admin('post', other, { ...report, release: null }, 201);
  assert.deepEqual(separate.potentialDuplicates, []);
  await admin('patch', item + '/status', { status: 'closed', resolution: 'duplicate', duplicateOf: separate._id }, 400);
  await admin('patch', item, { assignee: tester.user.id }, 400);
  await dev('patch', item, { assignee: developer.user.id }, 403);
  const move = (who, status, extra = {}, code) => who('patch', item + '/status', { status, ...extra }, code);
  await move(dev, 'in_progress', {}, 403);
  await admin('patch', item, { assignee: developer.user.id });
  await move(dev, 'resolved', {}, 400);
  await move(dev, 'in_progress');
  await move(dev, 'ready_for_qa', {}, 400);
  await move(dev, 'ready_for_qa', { fixDescription: 'Retry payment' });
  await move(qa, 'testing');
  const verification = { testCaseCreated: true, testPassed: true, regressionPassed: true, documentationUpdated: true };
  await move(dev, 'resolved', { verification }, 403);
  await move(qa, 'resolved', { verification: { ...verification, testPassed: 'false' } }, 400);
  await move(qa, 'in_progress', { verification: { comment: 'Still fails' } });
  await move(admin, 'ready_for_qa', { fixDescription: 'Correct retry handling' });
  await move(qa, 'testing');
  await move(admin, 'resolved', { verification }, 403);
  await move(qa, 'resolved', { verification });
  await move(admin, 'closed', {}, 403);
  await move(qa, 'closed');
  const saved = await dev('get', item);
  assert.equal(saved.status, 'closed');
  assert.equal(saved.reopenCount, 1);
  assert.deepEqual(saved.verificationHistory.map(v => v.passed), [false, true]);
  assert.equal((await readiness()).status, 'ready');
  await admin('patch', rel, { ciPassed: 'false' }, 400);
  await admin('patch', rel, { ciPassed: false });
  assert.equal((await readiness()).status, 'blocked');
  await admin('patch', rel, { ciPassed: true });
  const copies = await Promise.all([1, 2].map(() => admin('post', issues, report, 201)));
  assert.notEqual(copies[0].key, copies[1].key);
  assert.equal(copies[0].potentialDuplicates[0].similarity, 100);
  assert.equal((await readiness()).status, 'blocked');
  const scored = await admin('get', issues);
  assert.equal(scored.find(row => row._id === copies[0]._id).risk.score, 82);
  assert.equal((await readiness()).blockingIssues.length, 2);
  await admin('delete', path + '/members/' + developer.user.id);
  await dev('get', item, undefined, 404);
  await admin('post', '/auth/logout');
  await admin('get', '/auth/me', undefined, 401);
});
