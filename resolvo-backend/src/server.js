import { pathToFileURL } from 'node:url';
import { createApp } from './app.js';
import { config } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';

export async function startServer() {
  await connectDB(config.mongoUri);
  const server = createApp({ allowedOrigins: config.corsOrigins }).listen(config.port, () => {
    console.log(`Server running on port ${config.port}`);
  });
  return server;
}

async function shutdown(server, signal) {
  console.log(`${signal} received. Shutting down...`);
  server.close(async (error) => {
    if (error) {
      console.error('Failed to close server:', error);
      process.exitCode = 1;
    }

    try {
      await disconnectDB();
    } catch (disconnectError) {
      console.error('Failed to disconnect from MongoDB:', disconnectError);
      process.exitCode = 1;
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer()
    .then((server) => {
      process.once('SIGINT', () => shutdown(server, 'SIGINT'));
      process.once('SIGTERM', () => shutdown(server, 'SIGTERM'));
    })
    .catch((error) => {
      console.error('Failed to start server:', error.message);
      process.exitCode = 1;
    });
}
