'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import api, { clearAccessToken, getAccessToken, setAccessToken } from '@/services/api';
import { setDisplayPrefs } from '@/utils/format';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const sessionEpochRef = useRef(0);
  const router = useRouter();

  const fetchMe = useCallback(async () => {
    const epochAtStart = sessionEpochRef.current;
    try {
      const token = getAccessToken();
      if (!token) {
        if (sessionEpochRef.current === epochAtStart) {
          setUser(null);
        }
        return;
      }
      const res = await api.get('/auth/me');
      if (sessionEpochRef.current !== epochAtStart) return;
      const u = res.data?.data?.user || null;
      if (u?.financePreferences) setDisplayPrefs(u.financePreferences);
      setUser(u);
    } catch {
      if (sessionEpochRef.current !== epochAtStart) return;
      clearAccessToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { user: loggedUser, accessToken } = res.data?.data || {};
    if (!accessToken) {
      throw new Error('Authentication token missing from server response');
    }
    sessionEpochRef.current += 1;
    setAccessToken(accessToken);
    if (loggedUser?.financePreferences) setDisplayPrefs(loggedUser.financePreferences);
    setUser(loggedUser);
    return loggedUser;
  };

  const register = async (name, email, password) => {
    const res = await api.post('/auth/register', { name, email, password });
    const { user: createdUser, accessToken } = res.data?.data || {};
    if (!accessToken) {
      throw new Error('Authentication token missing from server response');
    }
    sessionEpochRef.current += 1;
    setAccessToken(accessToken);
    if (createdUser?.financePreferences) setDisplayPrefs(createdUser.financePreferences);
    setUser(createdUser);
    return createdUser;
  };

  const logout = async () => {
    sessionEpochRef.current += 1;
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    } finally {
      clearAccessToken();
      setUser(null);
      router.push('/login');
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser: fetchMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
