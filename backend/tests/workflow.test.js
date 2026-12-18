import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto, { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import { MongoRateLimitStore } from '../src/middleware/MongoRateLimitStore.js';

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
  const throttleOne = new MongoRateLimitStore('test-shared');
  const throttleTwo = new MongoRateLimitStore('test-shared');
  throttleOne.init({ windowMs: 60_000 });
  throttleTwo.init({ windowMs: 60_000 });
  await throttleOne.resetKey('parallel-account');
  const bucketCounts = await Promise.all(Array.from({ length: 5 }, (_, index) =>
    (index % 2 ? throttleOne : throttleTwo).increment('parallel-account')));
  assert.deepEqual(bucketCounts.map(bucket => bucket.totalHits).sort((a, b) => a - b), [1, 2, 3, 4, 5]);
  await throttleOne.resetKey('parallel-account');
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
  const firstRegistration = await client.post('/api/v1/auth/register').send(account('owner'));
  assert.equal(firstRegistration.status, 202);
  assert.equal(firstRegistration.body.data, null);
  const duplicateRegistration = await client.post('/api/v1/auth/register').send(account('owner'));
  assert.equal(duplicateRegistration.status, firstRegistration.status);
  assert.deepEqual(duplicateRegistration.body, firstRegistration.body);
  const register = async name => {
    const response = await guest('post', '/auth/register', account(name), 202);
    assert.equal(response, null);
    return guest('post', '/auth/login', account(name));
  };
  const owner = await guest('post', '/auth/login', account('owner'));
  const developer = await register('developer');
  const tester = await register('tester');
  const admin = as(owner.token), dev = as(developer.token), qa = as(tester.token);
  assert.notEqual((await User.findById(owner.user.id).select('+passwordHash')).passwordHash, password);
  await guest('post', '/auth/login', { ...account('owner'), password: 'wrong' }, 401);
  assert.equal((await admin('get', '/auth/me')).user.id, owner.user.id);
  const ownerSecondSession = await guest('post', '/auth/login', account('owner'));
  const legacySalt = randomUUID().replaceAll('-', '');
  await User.updateOne(
    { _id: owner.user.id },
    { $set: { passwordHash: `${legacySalt}:${crypto.scryptSync(password, legacySalt, 64).toString('hex')}` } },
  );
  const upgradedLogin = await guest('post', '/auth/login', account('owner'));
  assert.match((await User.findById(owner.user.id).select('+passwordHash')).passwordHash, /^scrypt\$1\$/);
  await as(upgradedLogin.token)('get', '/auth/me');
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
  const concurrentMember = await User.create({
    name: 'Concurrent member',
    email: 'concurrent@example.org',
    passwordHash: 'unused-test-hash',
  });
  const memberAttempts = await Promise.all([1, 2].map(() => client
    .post('/api/v1' + path + '/members')
    .set('Authorization', 'Bearer ' + owner.token)
    .send({ email: concurrentMember.email, role: 'developer' })));
  assert.deepEqual(memberAttempts.map(result => result.status).sort(), [200, 409]);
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
  await move(qa, 'in_progress', {}, 400);
  await move(qa, 'in_progress', { verification: { comment: 'Regression after approval' } });
  const reopened = await qa('get', item);
  assert.equal(reopened.status, 'in_progress');
  assert.equal(reopened.verificationHistory.at(-1).comment, 'Regression after approval');
  assert.equal(reopened.fixedBy, null);
  await move(admin, 'ready_for_qa', { fixDescription: 'Fix regression' });
  await move(qa, 'testing');
  await move(qa, 'resolved', { verification });
  await move(admin, 'closed', {}, 403);
  await move(qa, 'closed');
  const saved = await dev('get', item);
  assert.equal(saved.status, 'closed');
  assert.equal(saved.reopenCount, 2);
  assert.deepEqual(saved.verificationHistory.map(v => v.passed), [false, true, false, true]);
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
  const duplicateStatus = issues + '/' + copies[0]._id + '/status';
  const duplicate = { status: 'closed', resolution: 'duplicate', duplicateOf: issue._id };
  await qa('patch', duplicateStatus, duplicate, 403);
  await dev('patch', duplicateStatus, { status: 'closed', resolution: 'wontfix' }, 403);
  await admin('patch', duplicateStatus, { status: 'closed', resolution: 'duplicate' }, 400);
  await admin('patch', duplicateStatus, { ...duplicate, duplicateOf: copies[0]._id }, 400);
  const dismissed = await admin('patch', duplicateStatus, duplicate);
  assert.equal(dismissed.duplicateOf, issue._id);
  assert.equal(dismissed.resolution, 'duplicate');
  const declined = await admin('patch', issues + '/' + copies[1]._id + '/status', {
    status: 'closed', resolution: 'wontfix',
  });
  assert.equal(declined.resolution, 'wontfix');
  assert.equal(declined.verificationHistory.length, 0);
  assert.equal((await readiness()).unresolvedCount, 0);
  await admin('delete', path + '/members/' + developer.user.id);
  await dev('get', item, undefined, 404);
  await admin('delete', path);
  await admin('get', path);
  await admin('get', issues);
  await admin('get', path + '/releases');
  await admin('get', rel + '/readiness');
  await admin('post', issues, report, 409);
  await admin('patch', path, { name: 'Must reactivate first' }, 409);
  await admin('patch', item + '/status', { status: 'in_progress' }, 409);
  await admin('post', item + '/comments', { body: 'Archived comment' }, 409);
  await admin('post', path + '/releases', { version: '2.0' }, 409);
  await admin('patch', rel, { coverage: 50 }, 409);
  await admin('patch', path, { status: 'active', name: 'Not an explicit reactivation' }, 409);
  await admin('patch', path, { status: 'active' });
  await admin('post', item + '/comments', { body: 'Writable after reactivation' }, 201);
  await admin('post', '/auth/logout');
  await admin('get', '/auth/me', undefined, 401);
  await as(ownerSecondSession.token)('get', '/auth/me');
  await as(ownerSecondSession.token)('post', '/auth/logout-all');
  await as(ownerSecondSession.token)('get', '/auth/me', undefined, 401);
  await as(upgradedLogin.token)('get', '/auth/me', undefined, 401);
});
