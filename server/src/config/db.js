import mongoose from 'mongoose';
import { redactCredentials } from '../utils/redact.js';

const { connection } = mongoose;

// After the initial connection, the MongoDB driver reconnects on its own, so these
// listeners only report state changes; no extra retry logic or legacy options are needed.
connection.on('connected', () => {
  console.log(`MongoDB connected: ${connection.host}/${connection.name}`);
});
connection.on('disconnected', () => {
  console.warn('MongoDB disconnected.');
});
connection.on('reconnected', () => {
  console.log('MongoDB reconnected.');
});
connection.on('error', (error) => {
  console.error(`MongoDB connection error: ${redactCredentials(error.message)}`);
});

export async function connectDB(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  return connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
