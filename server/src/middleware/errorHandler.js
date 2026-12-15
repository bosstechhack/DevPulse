import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { redactCredentials } from '../utils/redact.js';

// Express 5 forwards errors thrown or rejected in async handlers here automatically.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Request validation failed.',
      errors: err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON in request body.',
    });
  }

  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: 'Request body is too large.',
    });
  }

  const status = err.statusCode ?? err.status;
  const statusCode = Number.isInteger(status) && status >= 400 && status < 600 ? status : 500;

  if (statusCode >= 500) {
    if (!env.isTest) {
      console.error(redactCredentials(err.stack ?? String(err)));
    }
    // Never expose internal error details or stack traces to clients.
    return res.status(statusCode).json({
      success: false,
      message: 'Internal server error.',
    });
  }

  return res.status(statusCode).json({
    success: false,
    message: err.message,
  });
}
