// Creates an Error the central error handler turns into { success: false, message } with this status.
export function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}
