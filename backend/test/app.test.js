import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { buildApp } from '../src/app.js';

let app;

before(async () => {
  app = buildApp({ databasePath: ':memory:' });
  await app.ready();
});

after(async () => app.close());

test('returns hello messages from the API and database', async () => {
  const response = await app.inject({ method: 'GET', url: '/api/hello' });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), {
    message: 'Hello World from the backend API',
    databaseMessage: 'Hello World from the database'
  });
});

test('updates and reads the persisted message', async () => {
  const update = await app.inject({
    method: 'PUT',
    url: '/api/message',
    payload: { text: 'Hello from the CRUD flow' }
  });
  const read = await app.inject({ method: 'GET', url: '/api/message' });

  assert.equal(update.statusCode, 200);
  assert.equal(update.json().text, 'Hello from the CRUD flow');
  assert.equal(read.json().text, 'Hello from the CRUD flow');
});

test('rejects an empty message', async () => {
  const response = await app.inject({
    method: 'PUT',
    url: '/api/message',
    payload: { text: '' }
  });

  assert.equal(response.statusCode, 400);
});
