import { redactCredentials } from '../src/utils/redact.js';

describe('redactCredentials', () => {
  it('masks the user and password of an Atlas connection string', () => {
    const text = 'failed: mongodb+srv://devuser:s3cr3t@cluster0.example.mongodb.net/devpulse';

    expect(redactCredentials(text)).toBe(
      'failed: mongodb+srv://***@cluster0.example.mongodb.net/devpulse',
    );
  });

  it('masks every connection string in the text', () => {
    const text = 'a mongodb://u1:p1@host1/db b mongodb://u2@host2/db';

    expect(redactCredentials(text)).toBe('a mongodb://***@host1/db b mongodb://***@host2/db');
  });

  it('leaves text without credentials unchanged', () => {
    const text = 'connect ECONNREFUSED 127.0.0.1:27017 (mongodb://127.0.0.1:27017/devpulse)';

    expect(redactCredentials(text)).toBe(text);
  });
});
