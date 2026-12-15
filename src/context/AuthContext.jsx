'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/services/api';
import { setDisplayPrefs } from '@/utils/format';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const fetchMe = useCallback(async () => {
    try {
      const token =
        typeof window !== 'undefined' ? localStorage.getItem('finsight_access_token') : null;
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }
      const res = await api.get('/auth/me');
      const u = res.data?.data?.user || null;
      if (u?.financePreferences) setDisplayPrefs(u.financePreferences);
      setUser(u);
    } catch {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('finsight_access_token');
      }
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
    const { user: loggedUser, accessToken } = res.data.data;
    localStorage.setItem('finsight_access_token', accessToken);
    if (loggedUser?.financePreferences) setDisplayPrefs(loggedUser.financePreferences);
    setUser(loggedUser);
    return loggedUser;
  };

  const register = async (name, email, password) => {
    const res = await api.post('/auth/register', { name, email, password });
    const { user: createdUser, accessToken } = res.data.data;
    localStorage.setItem('finsight_access_token', accessToken);
    if (createdUser?.financePreferences) setDisplayPrefs(createdUser.financePreferences);
    setUser(createdUser);
    return createdUser;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    } finally {
      localStorage.removeItem('finsight_access_token');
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
