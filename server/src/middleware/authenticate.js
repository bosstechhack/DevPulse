import mongoose from 'mongoose';
import { verifyToken } from '../utils/jwt.js';
import { httpError } from '../utils/httpError.js';

// Requires "Authorization: Bearer <token>" and attaches only the user ID to req.userId.
// Whether that user still exists is checked by the handler that loads the user.
export function authenticate(req, res, next) {
  const match = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '');
  if (!match) {
    return next(httpError(401, 'Authentication required.'));
  }

  let payload;
  try {
    payload = verifyToken(match[1]);
  } catch {
    return next(httpError(401, 'Invalid or expired token.'));
  }

  if (!mongoose.isValidObjectId(payload.sub)) {
    return next(httpError(401, 'Invalid or expired token.'));
  }

  req.userId = payload.sub;
  return next();
}
