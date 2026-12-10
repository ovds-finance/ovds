/**
 * MoR workspace auth context.
 *
 * The MoR (Ministry of Revenues) workspace authenticates regulator staff
 * (TAX_INSPECTOR / VERIFIED_AUDITOR / ADMIN) against the backend `/api/auth`
 * endpoints. Tokens are kept in memory + localStorage like the main app.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

export interface MorUser {
  id: string;
  username: string;
  email: string;
  role: string;
  displayName?: string;
}

interface AuthState {
  user: MorUser | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

const STORAGE_KEY = 'mor-auth-user';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<MorUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore session on boot.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setUser(JSON.parse(raw) as MorUser);
    } catch {
      /* corrupted cache — ignore */
    }
    setLoading(false);
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      throw new Error(body.message ?? 'Login failed');
    }
    const data = (await res.json()) as { user?: MorUser };
    const resolved = data.user ?? {
      id: 'mor-user',
      username,
      email: username,
      role: 'TAX_INSPECTOR',
    };
    setUser(resolved);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(resolved));
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: !!user,
      loading,
      login,
      logout,
    }),
    [user, loading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
