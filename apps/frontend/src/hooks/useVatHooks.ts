/**
 * VAT hooks — canonical re-export from services/vatApi.
 *
 * Implementation lives in services/vatApi.ts alongside constants, types,
 * and pure API functions. This file satisfies the AGENTS.md rule that
 * hooks (`use*.ts`) live under src/hooks/.
 */
export {
  useVatFilings,
  useVatDashboard,
  useInputLedger,
  useOutputLedger,
  useWithholding,
  useReverseCharges,
  useRefundClaims,
  useVatNotes,
  useExportEvidence,
  useVatPage,
  useEtaxSubmissions,
  useVatApportionment,
} from '../services/vatApi';
