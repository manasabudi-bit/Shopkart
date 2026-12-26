import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshUnread = useCallback(async (activeToken) => {
    if (!activeToken) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const data = await api.get('/notifications');
      setUnreadNotifications(Number(data.unreadCount) || 0);
    } catch {
      // keep existing count on transient failure
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      const saved = getStoredToken();
      if (!saved) {
        if (mounted) setLoading(false);
        return;
      }
      try {
        const data = await api.get('/auth/me');
        if (mounted) {
          setUser(data.user);
          setToken(saved);
          refreshUnread(saved);
        }
      } catch {
        setStoredToken(null);
        if (mounted) {
          setUser(null);
          setToken(null);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    bootstrap();
    return () => {
      mounted = false;
    };
  }, [refreshUnread]);

  const login = useCallback(async (email, password) => {
    const data = await api.post('/auth/login', { email, password });
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    refreshUnread(data.token);
    return data.user;
  }, [refreshUnread]);

  const register = useCallback(async (name, email, password) => {
    const data = await api.post('/auth/register', { name, email, password });
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    setUnreadNotifications(0);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    setUnreadNotifications(0);
  }, []);

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        unreadNotifications,
        setUnreadNotifications,
        refreshUnread: () => refreshUnread(token),
        login,
        register,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
