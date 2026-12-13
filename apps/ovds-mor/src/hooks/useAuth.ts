// Re-export the MoR auth hook from its context so callers can import from
// the canonical hooks directory instead of reaching into contexts/.
export { useAuth } from '../contexts/AuthContext';
