import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/auth.api.js';
import { onUnauthorized, tokenStorage } from '../api/axios.js';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // True only while a stored token is being checked on first load.
  const [loading, setLoading] = useState(() => Boolean(tokenStorage.get()));
  // Set when the stored token could not be checked (server down or erroring); the token is kept.
  const [restoreError, setRestoreError] = useState('');
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  // True after an explicit sign-out, so the next sign-in starts on the Dashboard instead of
  // returning to the page the previous user was viewing. Cleared when a new session starts.
  const [signedOut, setSignedOut] = useState(false);

  // Restore the session from a stored token. Only a 401 means the token is invalid, and the
  // axios interceptor already clears it in that case. A network error or 5xx keeps the token
  // so the user can retry instead of being signed out.
  useEffect(() => {
    if (!tokenStorage.get()) return undefined;
    let cancelled = false;
    authApi
      .me()
      .then(({ user: current }) => {
        if (!cancelled) setUser(current);
      })
      .catch((error) => {
        if (!cancelled && error.status !== 401) setRestoreError(error.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [restoreAttempt]);

  const retryRestore = useCallback(() => {
    setRestoreError('');
    setLoading(true);
    setRestoreAttempt((attempt) => attempt + 1);
  }, []);

  // Any authenticated request that returns 401 signs the user out; ProtectedRoute
  // then sends them to the login page.
  useEffect(() => {
    onUnauthorized(() => setUser(null));
    return () => onUnauthorized(() => {});
  }, []);

  const startSession = useCallback(({ token, user: signedIn }) => {
    tokenStorage.set(token);
    setRestoreError('');
    setSignedOut(false);
    setUser(signedIn);
  }, []);

  const login = useCallback(
    async (email, password) => startSession(await authApi.login({ email, password })),
    [startSession],
  );

  const register = useCallback(
    async (name, email, password) => startSession(await authApi.register({ name, email, password })),
    [startSession],
  );

  const logout = useCallback(() => {
    tokenStorage.clear();
    setRestoreError('');
    setSignedOut(true);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      loading,
      restoreError,
      signedOut,
      retryRestore,
      login,
      register,
      logout,
    }),
    [user, loading, restoreError, signedOut, retryRestore, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
