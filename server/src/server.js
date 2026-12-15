import app from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { redactCredentials } from './utils/redact.js';

async function start() {
  try {
    await connectDB(env.mongoUri);
  } catch (error) {
    console.error(`Failed to connect to MongoDB: ${redactCredentials(error.message)}`);
    process.exit(1);
  }

  const server = app.listen(env.port, (error) => {
    if (error) {
      console.error(`Failed to start HTTP server: ${error.message}`);
      process.exit(1);
    }
    console.log(`DevPulse API listening on port ${env.port} (${env.nodeEnv})`);
  });

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`${signal} received, shutting down.`);
    // Stop accepting requests, let in-flight ones finish, then close the database connection.
    server.close(async () => {
      try {
        await disconnectDB();
        process.exit(0);
      } catch (error) {
        console.error(`Error while closing MongoDB connection: ${redactCredentials(error.message)}`);
        process.exit(1);
      }
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
