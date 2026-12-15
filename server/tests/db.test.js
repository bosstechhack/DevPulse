import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import '../src/config/db.js';

describe('MongoDB connection event logging', () => {
  let log;
  let warn;
  let error;

  beforeEach(() => {
    log = jest.spyOn(console, 'log').mockImplementation(() => {});
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    error = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('logs connected, disconnected and reconnected events', () => {
    mongoose.connection.emit('connected');
    mongoose.connection.emit('disconnected');
    mongoose.connection.emit('reconnected');

    expect(log).toHaveBeenCalledWith(expect.stringMatching(/^MongoDB connected: /));
    expect(warn).toHaveBeenCalledWith('MongoDB disconnected.');
    expect(log).toHaveBeenCalledWith('MongoDB reconnected.');
  });

  it('logs connection errors without exposing credentials', () => {
    mongoose.connection.emit(
      'error',
      new Error('bad auth for mongodb+srv://devuser:s3cr3t@cluster0.example.mongodb.net'),
    );

    expect(error).toHaveBeenCalledTimes(1);
    const [message] = error.mock.calls[0];
    expect(message).toMatch(/^MongoDB connection error: /);
    expect(message).not.toMatch(/devuser|s3cr3t/);
  });
});
