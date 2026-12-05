import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('taskpilot_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('taskpilot_token') || null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('taskpilot_token')));

  const logout = useCallback(() => {
    localStorage.removeItem('taskpilot_token');
    localStorage.removeItem('taskpilot_user');
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => logout();
    window.addEventListener('taskpilot:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('taskpilot:unauthorized', handleUnauthorized);
  }, [logout]);

  useEffect(() => {
    async function verifySession() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const profile = await authService.me();
        if (profile) {
          setUser(profile);
          localStorage.setItem('taskpilot_user', JSON.stringify(profile));
        }
      } catch {
        logout();
      } finally {
        setLoading(false);
      }
    }
    verifySession();
  }, [token, logout]);

  const saveSession = (nextUser, nextToken) => {
    localStorage.setItem('taskpilot_token', nextToken);
    localStorage.setItem('taskpilot_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  };

  const login = async (email, password) => {
    const { user: loggedUser, token: jwtToken } = await authService.login({ email, password });
    saveSession(loggedUser, jwtToken);
    return loggedUser;
  };

  const register = async (name, email, password) => {
    const { user: newUser, token: jwtToken } = await authService.register({
      name,
      email,
      password,
    });
    saveSession(newUser, jwtToken);
    return newUser;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
