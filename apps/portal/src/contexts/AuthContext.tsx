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
import { useQueryClient } from '@tanstack/react-query';

import {
  Role,
  AuthUser,
  Permission,
  getStoredToken,
  storeSession,
  clearSession as clearStoredSession,
  isJwtExpired,
  minutesUntilExpiry,
  getLoginRedirectForRole,
  isMachineRole,
  getPermissions,
} from '@ovds/shared';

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
  const queryClient = useQueryClient();

  /**
   * Drop every trace of the previous session.
   *
   * React Query's cache is module-scoped and outlives the React tree, so without
   * this the next user signing in on the same tab is served the previous user's
   * invoices, VAT filings and ledger entries until they happen to refetch. The
   * selected tenant must go too, otherwise the API interceptor forwards the
   * previous tenant in `x-company-id` on the new user's very first request.
   */
  const purgeSessionState = useCallback(() => {
    queryClient.clear();
    try {
      localStorage.removeItem(SELECTED_COMPANY_KEY);
    } catch {
      /* private mode — nothing to clear */
    }
  }, [queryClient]);

  const [state, setState] = useState<AuthState>(() => {
    const token = getStoredToken();
    const user = getStoredToken() ? JSON.parse(localStorage.getItem('ovds_user') ?? 'null') : null;
    const authenticated = !!(token && user?.id && user?.role && !isJwtExpired(token));
    if (!authenticated) {
      clearStoredSession();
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
      // A fresh identity must never inherit the previous identity's cached rows.
      queryClient.clear();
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
    [queryClient],
  );

  const logout = useCallback(() => {
    const token = getStoredToken();
    if (token) {
      fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    }
    clearStoredSession();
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
        clearStoredSession();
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
      clearStoredSession();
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
