import { createContext, useContext, useEffect, useState } from 'react';
import { api, token } from '../api/client.js';

const AuthContext = createContext(null);
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(token.get()));

  useEffect(() => {
    if (token.get()) {
      api('/auth/me')
        .then((data) => setUser(data.user))
        .catch(() => {})
        .finally(() => setChecking(false));
    }
    const onExpired = () => setUser(null);
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  async function authenticate(mode, form) {
    const data = await api(`/auth/${mode}`, { method: 'POST', body: form });
    token.set(data.token);
    setUser(data.user);
  }

  async function refreshUser() {
    const data = await api('/auth/me');
    setUser(data.user);
  }

  function logout() {
    token.clear();
    setUser(null);
  }

  const value = {
    user,
    checking,
    isAdmin: user?.role === 'admin',
    authenticate,
    refreshUser,
    logout,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
