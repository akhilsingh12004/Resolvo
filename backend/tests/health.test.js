import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';

describe('GET /api/health', () => {
  it('reports the app and database as healthy when connected', async () => {
    const app = createApp({ isDatabaseConnected: () => true });
    const response = await request(app).get('/api/health');

    assert.equal(response.status, 200);
    const versioned = await request(app).get('/api/v1/health').expect(200);
    assert.equal(versioned.body.data.database, 'connected');
    assert.equal(response.body.data.status, 'ok');
    assert.equal(response.body.data.database, 'connected');
    assert.equal(response.body.error, null);
    assert.equal('environment' in response.body.data, false);
  });

  it('reports a degraded service when the database is disconnected', async () => {
    const app = createApp({ isDatabaseConnected: () => false });
    const response = await request(app).get('/api/health');

    assert.equal(response.status, 503);
    assert.equal(response.body.data.status, 'degraded');
    assert.equal(response.body.data.database, 'disconnected');
    assert.equal(response.body.error, 'DATABASE_UNAVAILABLE');
  });
});

describe('Unknown API routes', () => {
  it('returns a structured 404 response', async () => {
    const response = await request(createApp()).get('/api/not-a-route');

    assert.equal(response.status, 404);
    assert.equal(response.body.success, false);
    assert.equal(response.body.error, 'NOT_FOUND');
  });
});

describe('Request validation and authentication', () => {
  it('rejects a protected project request without a bearer token', async () => {
    const response = await request(createApp()).get('/api/v1/projects');

    assert.equal(response.status, 401);
    assert.equal(response.body.error, 'UNAUTHENTICATED');
  });

  it('rejects JSON scalar request bodies', async () => {
    const response = await request(createApp())
      .post('/api/v1/auth/register')
      .set('Content-Type', 'application/json')
      .send('"not-an-object"');

    assert.equal(response.status, 400);
    assert.equal(response.body.error, 'VALIDATION_ERROR');
  });
});
