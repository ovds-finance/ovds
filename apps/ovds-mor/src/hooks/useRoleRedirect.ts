/**
 * useRoleRedirect — keeps MoR staff on the correct workspace shell.
 *
 * The MoR app is only for regulator roles (TAX_INSPECTOR, VERIFIED_AUDITOR,
 * ADMIN). Any other authenticated role is bounced to the main app's default
 * route so a taxpayer session cannot browse the oversight workspace.
 */
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const MOR_ROLES = ['TAX_INSPECTOR', 'VERIFIED_AUDITOR', 'ADMIN', 'SPURADMIN', 'SUPERADMIN'];

/** Main-app fallback for non-regulator roles. */
const MAIN_APP_URL = import.meta.env.VITE_APP_URL ?? '/';

export function useRoleRedirect(): void {
  const { user, isAuthenticated, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading || !isAuthenticated || !user) return;
    if (!MOR_ROLES.includes(user.role)) {
      // Non-regulator role — send them to their own app shell.
      window.location.href = MAIN_APP_URL;
    }
  }, [user, isAuthenticated, loading, navigate]);
}
