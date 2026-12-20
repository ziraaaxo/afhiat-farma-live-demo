import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, prefetchAppData, setAuthToken } from '../api/client.js';

const AuthContext = createContext(null);

const STORAGE_KEY = 'apotek-afhiat-farma-session';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      setLoading(false);
      return;
    }
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      parsed = null;
    }
    if (!parsed || !parsed.token) {
      setLoading(false);
      return;
    }
    setAuthToken(parsed.token);
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.user);
        prefetchAppData();
      })
      .catch(() => {
        setAuthToken(null);
        window.localStorage.removeItem(STORAGE_KEY);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (username, password) => {
    const res = await api.post('/auth/login', { username, password });
    setAuthToken(res.token);
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ token: res.token, user: res.user })
    );
    setUser(res.user);
    prefetchAppData();
    return res.user;
  }, []);

  const logout = useCallback(() => {
    setAuthToken(null);
    window.localStorage.removeItem(STORAGE_KEY);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider.');
  return ctx;
}
