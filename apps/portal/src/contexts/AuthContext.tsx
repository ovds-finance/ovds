/**
 * AuthContext for the Client Portal (apps/portal).
 *
 * Provides JWT session management, role-based auth state, and RBAC helpers
 * powered by @ovds/shared's route policy and role-to-app routing.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import axios from 'axios';

import {
  Role,
  AuthUser,
  Permission,
  getLoginRedirectForRole,
  isMachineRole,
  getPermissions,
} from '@ovds/shared';

// ---------------------------------------------------------------------------
// Session helpers — not yet exported by @ovds/shared; implemented locally
// ---------------------------------------------------------------------------

const TOKEN_KEY = 'ovds_token';
const USER_KEY  = 'ovds_user';

function getStoredToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

function storeSession(token: string, user: unknown): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch { /* private mode */ }
}

function clearSession(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch { /* private mode */ }
}

function isJwtExpired(token: string): boolean {
  try {
    const [, payload] = token.split('.');
    if (!payload) return true;
    const decoded = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    if (typeof decoded.exp !== 'number') return false;
    return decoded.exp * 1000 < Date.now();
  } catch { return true; }
}

function minutesUntilExpiry(token: string): number | null {
  try {
    const [, payload] = token.split('.');
    if (!payload) return null;
    const decoded = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    if (typeof decoded.exp !== 'number') return null;
    return Math.max(0, Math.round((decoded.exp * 1000 - Date.now()) / 60_000));
  } catch { return null; }
}

// ---------------------------------------------------------------------------

/** Tenant selection is part of the session, not device state. */
const SELECTED_COMPANY_KEY = 'selectedCompanyId';

export interface PortalAuthUser extends AuthUser {
  id: string;
  username: string;
  email: string;
  role: string;
  companyId: string | null;
}

interface AuthState {
  user: PortalAuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  expiresInMinutes: number | null;
  redirectPath: string | null;
  isMachineToken: boolean;
}

interface AuthContextValue extends AuthState {
  login: (token: string, user: PortalAuthUser, redirectPath?: string | null, isMachineToken?: boolean) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
  can: (permission: Permission) => boolean;
  is: (...roles: string[]) => boolean;
  isMachine: boolean;
}

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  /**
   * Drop every trace of the previous session.
   *
   * The selected tenant must be cleared, otherwise the API interceptor forwards the
   * previous tenant in `x-company-id` on the new user's very first request.
   */
  const purgeSessionState = useCallback(() => {
    try {
      localStorage.removeItem(SELECTED_COMPANY_KEY);
    } catch {
      /* private mode — nothing to clear */
    }
  }, []);

  const [state, setState] = useState<AuthState>(() => {
    const token = getStoredToken();
    const user = getStoredToken() ? JSON.parse(localStorage.getItem('ovds_user') ?? 'null') : null;
    const authenticated = !!(token && user?.id && user?.role && !isJwtExpired(token));
    if (!authenticated) {
      clearSession();
    }
    return {
      user: authenticated ? user : null,
      token: authenticated ? token : null,
      isAuthenticated: authenticated,
      isLoading: authenticated,
      expiresInMinutes: authenticated && token ? minutesUntilExpiry(token) : null,
      redirectPath: null,
      isMachineToken: false,
    };
  });

  const login = useCallback(
    (token: string, user: PortalAuthUser, redirectPath: string | null = '/', isMachineToken = false) => {
      storeSession(token, user);
      setState({
        user,
        token,
        isAuthenticated: true,
        isLoading: false,
        expiresInMinutes: minutesUntilExpiry(token),
        redirectPath,
        isMachineToken,
      });
      // Notify any listeners (e.g. cross-tab logout sync)
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('ovds:login'));
      }
    },
    [],
  );

  const logout = useCallback(() => {
    const token = getStoredToken();
    if (token) {
      fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    }
    clearSession();
    purgeSessionState();
    setState({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      expiresInMinutes: null,
      redirectPath: null,
      isMachineToken: false,
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ovds:logout'));
    }
  }, [purgeSessionState]);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setState((prev) => ({ ...prev, isLoading: false }));
      return;
    }
    try {
      const res = await axios.get(`${API_BASE}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data: PortalAuthUser = res.data?.data ?? res.data;
      if (data?.id && data?.role) {
        const roleStr = data.role as Role;
        const redirectPath = isMachineRole(roleStr) ? null : getLoginRedirectForRole(roleStr);
        setState((prev) => ({
          ...prev,
          user: data,
          isLoading: false,
          redirectPath,
          isMachineToken: isMachineRole(roleStr),
        }));
        storeSession(token, data);
      } else {
        setState((prev) => ({ ...prev, isLoading: false }));
      }
    } catch {
      // token invalid or network error — force logout
      setState((prev) => ({ ...prev, isLoading: false }));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('ovds:session-expired'));
      }
    }
  }, []);  // API_BASE is a module-level constant — not a reactive dependency

  // Validate token against /auth/me on mount only
  useEffect(() => {
    if (state.user && state.token && !isJwtExpired(state.token)) {
      refreshUser();
    } else {
      setState((prev) => ({ ...prev, isLoading: false }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // intentionally run once on mount

  // Cross-tab logout / session expiry sync
  useEffect(() => {
    const handleStorage = () => {
      const token = getStoredToken();
      const user = getStoredToken() ? JSON.parse(localStorage.getItem('ovds_user') ?? 'null') : null;
      const authenticated = !!(token && user?.id && user?.role && !isJwtExpired(token));

      if (!authenticated) {
        clearSession();
        purgeSessionState();
        setState({
          user: null,
          token: null,
          isAuthenticated: false,
          isLoading: false,
          expiresInMinutes: null,
          redirectPath: null,
          isMachineToken: false,
        });
      }
    };

    const handleSessionExpired = () => {
      clearSession();
      purgeSessionState();
      setState((prev) => ({
        ...prev,
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
      }));
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('ovds:session-expired', handleSessionExpired);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('ovds:session-expired', handleSessionExpired);
    };
  }, [purgeSessionState]);

  const can = useCallback(
    (permission: Permission): boolean => {
      if (!state.user?.role) return false;
      const role = state.user.role as Role;
      if (role === Role.SPURADMIN || role === Role.SUPERADMIN) return true;
      try {
        const perms = getPermissions(role);
        return perms.includes(permission);
      } catch {
        return false;
      }
    },
    [state.user?.role],
  );

  const is = useCallback(
    (...roles: string[]): boolean => {
      if (!state.user?.role) return false;
      return roles.some((r) => r === state.user?.role);
    },
    [state.user?.role],
  );

  const value = useMemo<AuthContextValue>(() => {
    const roleStr = state.user?.role ?? '';
    const role = roleStr as Role;
    return {
      ...state,
      login,
      logout,
      refreshUser,
      can,
      is,
      isMachine: isMachineRole(role),
    };
  }, [state, login, logout, refreshUser, can, is]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
