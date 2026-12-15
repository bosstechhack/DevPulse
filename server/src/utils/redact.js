// Masks the "user:password@" part of any connection string so credentials never reach logs.
export function redactCredentials(text) {
  return String(text).replace(/([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, '$1***@');
}
