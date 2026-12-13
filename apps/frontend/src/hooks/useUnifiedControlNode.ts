/**
 * Unified Control Node hook — canonical re-export from services/unifiedControlApi.
 *
 * Implementation lives in services/unifiedControlApi.ts. This file satisfies
 * the AGENTS.md rule that hooks (`use*.ts`) live under src/hooks/.
 */
export { useUnifiedControlNode } from '../services/unifiedControlApi';
export type { UnifiedControlNodeDashboard } from '../services/unifiedControlApi';
