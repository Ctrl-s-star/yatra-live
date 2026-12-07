import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, User } from './api';

type AuthState = {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (b: { name: string; email: string; phone?: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);
const KEY = 'yatra.token';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore a saved session on launch
  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(KEY);
        if (saved) {
          const { user } = await api.me(saved);
          setUser(user);
          setToken(saved);
        }
      } catch {
        await AsyncStorage.removeItem(KEY);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const accept = async (r: { token: string; user: User }) => {
    await AsyncStorage.setItem(KEY, r.token);
    setToken(r.token);
    setUser(r.user);
  };

  const value: AuthState = {
    user,
    token,
    loading,
    login: async (email, password) => accept(await api.login(email, password)),
    register: async (b) => accept(await api.register(b)),
    logout: async () => {
      await AsyncStorage.removeItem(KEY);
      setUser(null);
      setToken(null);
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
