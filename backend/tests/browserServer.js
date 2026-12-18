import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import express from 'express';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';

export async function startBrowserServer(t) {
  process.env.JWT_SECRET = randomUUID();
  const db = 'resolvo_test_' + randomUUID().replaceAll('-', '');
  let server;
  t.after(async () => {
    try {
      server?.closeAllConnections();
      if (server?.listening) await new Promise((resolve) => server.close(resolve));
      if (mongoose.connection.name === db && mongoose.connection.readyState === 1) {
        await mongoose.connection.dropDatabase();
      }
    } finally {
      await mongoose.disconnect();
    }
  });
  await mongoose.connect('mongodb://127.0.0.1:27017/' + db, { serverSelectionTimeoutMS: 4000 });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  const app = createApp();
  app.use(express.static(fileURLToPath(new URL('../../frontend/dist/', import.meta.url))));
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return 'http://127.0.0.1:' + server.address().port;
}
