/**
 * Treasury hooks — canonical re-export from services/treasuryApi.
 *
 * Implementation lives in services/treasuryApi.ts. This file satisfies
 * the AGENTS.md rule that hooks (`use*.ts`) live under src/hooks/.
 */
export { useForecasts, usePaymentBatches } from '../services/treasuryApi';
