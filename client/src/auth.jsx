import { createContext, useContext, useEffect, useState } from 'react';
import { get, post } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(), [loading, setLoading] = useState(true);
  const refresh = async () => {
    const data = await get('/api/auth/me');
    setUser(data.authenticated ? data.user : null);
    return data;
  };
  useEffect(() => {
    refresh().catch(() => { setUser(null); }).finally(() => setLoading(false));
  }, []);
  const signIn = async (email, password) => {
    const data = await post('/api/auth/login', { email, password });
    setUser(data.user);
    return data;
  };
  const signUp = async (email, password) => {
    const data = await post('/api/auth/register', { email, password });
    setUser(data.user);
    return data;
  };
  const forgotPassword = email => post('/api/auth/forgot-password', { email });
  const resetPassword = (token, password) => post('/api/auth/reset-password', { token, password });
  const signOut = async () => {
    await post('/api/auth/logout', {});
    setUser(null);
    await refresh();
  };
  return <AuthContext.Provider value={{ user, loading, refresh, signIn, signUp, forgotPassword, resetPassword, signOut }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider.');
  return value;
};
