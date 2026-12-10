// Reference implementation for packages/features/banking-reconciliation
// Consumed by apps/bank (Port 4202 - OVDS Bank Integration Portal)
//
// Architectural rules enforced:
// 1. Imports Zod contracts from @ovds/contracts (never @ovds/database or @ovds/banking directly).
// 2. Scopes TanStack Query keys by ['bank', tenantId, ...] so cache never leaks across portals.
// 3. Uses @ovds/design-tokens CSS variables + @ovds/ui primitives (zero hardcoded hex colors).
// 4. Sends Idempotency-Key headers on settlement retries and manual webhook re-drives.

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

// Replace with generated imports from '@ovds/contracts'
export const BankGatewayEnum = z.enum(['TELEBIRR', 'CBE', 'ABYSSINIA', 'AWASH', 'DASHEN']);
export const SettlementStatusEnum = z.enum([
  'PENDING_WEBHOOK',
  'MATCHED',
  'SIGNATURE_FAILED',
  'AMOUNT_MISMATCH',
  'SETTLED_TO_LEDGER',
]);

export const BankTransactionSchema = z.object({
  id: z.string().uuid(),
  gateway: BankGatewayEnum,
  externalTxRef: z.string().min(1),
  taxpayerTin: z.string().regex(/^\d{10}$/),
  declarationId: z.string().uuid().nullable(),
  expectedAmountEtb: z.string(), // Decimal(19,4) serialized string
  receivedAmountEtb: z.string(),
  currency: z.literal('ETB'),
  status: SettlementStatusEnum,
  webhookReceivedAt: z.string().datetime(),
  ledgerJournalId: z.string().uuid().nullable(),
});

export type BankTransaction = z.infer<typeof BankTransactionSchema>;
export type BankGateway = z.infer<typeof BankGatewayEnum>;
export type SettlementStatus = z.infer<typeof SettlementStatusEnum>;

export const BankReconciliationFilterSchema = z.object({
  gateway: BankGatewayEnum.optional(),
  status: SettlementStatusEnum.optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(10).max(100).default(25),
});

export type BankReconciliationFilter = z.infer<typeof BankReconciliationFilterSchema>;

export const bankReconciliationKeys = {
  all: (tenantId: string) => ['bank', tenantId, 'reconciliation'] as const,
  list: (tenantId: string, filters: BankReconciliationFilter) =>
    [...bankReconciliationKeys.all(tenantId), 'list', filters] as const,
  detail: (tenantId: string, txId: string) =>
    [...bankReconciliationKeys.all(tenantId), 'detail', txId] as const,
};

export interface BankApiClient {
  listTransactions(
    tenantId: string,
    filters: BankReconciliationFilter
  ): Promise<{ items: BankTransaction[]; total: number }>;
  retryWebhookSettlement(
    tenantId: string,
    txId: string,
    idempotencyKey: string
  ): Promise<BankTransaction>;
}

export function useBankTransactions(
  api: BankApiClient,
  tenantId: string,
  filters: BankReconciliationFilter
) {
  return useQuery({
    queryKey: bankReconciliationKeys.list(tenantId, filters),
    queryFn: async () => {
      const parsedFilters = BankReconciliationFilterSchema.parse(filters);
      const raw = await api.listTransactions(tenantId, parsedFilters);
      return {
        items: z.array(BankTransactionSchema).parse(raw.items),
        total: raw.total,
      };
    },
    enabled: Boolean(tenantId),
    staleTime: 10_000,
  });
}

export function useRetrySettlement(api: BankApiClient, tenantId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: { txId: string; idempotencyKey: string }) => {
      const raw = await api.retryWebhookSettlement(
        tenantId,
        params.txId,
        params.idempotencyKey
      );
      return BankTransactionSchema.parse(raw);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(
        bankReconciliationKeys.detail(tenantId, updated.id),
        updated
      );
      queryClient.invalidateQueries({
        queryKey: bankReconciliationKeys.all(tenantId),
      });
    },
  });
}

const STATUS_BADGE_STYLES: Record<SettlementStatus, string> = {
  PENDING_WEBHOOK:
    'bg-[var(--ovds-color-surface-subtle)] text-[var(--ovds-color-text-secondary)] border-[var(--ovds-color-border-subtle)]',
  MATCHED:
    'bg-[var(--ovds-color-info-bg)] text-[var(--ovds-color-info-text)] border-[var(--ovds-color-info-border)]',
  SIGNATURE_FAILED:
    'bg-[var(--ovds-color-danger-bg)] text-[var(--ovds-color-danger-text)] border-[var(--ovds-color-danger-border)]',
  AMOUNT_MISMATCH:
    'bg-[var(--ovds-color-warning-bg)] text-[var(--ovds-color-warning-text)] border-[var(--ovds-color-warning-border)]',
  SETTLED_TO_LEDGER:
    'bg-[var(--ovds-color-success-bg)] text-[var(--ovds-color-success-text)] border-[var(--ovds-color-success-border)]',
};

export interface BankReconciliationViewProps {
  api: BankApiClient;
  tenantId: string;
}

export const BankReconciliationView: React.FC<BankReconciliationViewProps> = ({
  api,
  tenantId,
}) => {
  const [gateway, setGateway] = useState<BankGateway | undefined>(undefined);
  const [status, setStatus] = useState<SettlementStatus | undefined>(undefined);

  const filters: BankReconciliationFilter = {
    gateway,
    status,
    page: 1,
    pageSize: 25,
  };

  const { data, isLoading, isError } = useBankTransactions(api, tenantId, filters);
  const retryMutation = useRetrySettlement(api, tenantId);

  const handleRetry = (txId: string) => {
    const idempotencyKey = `bank-retry-${txId}-${crypto.randomUUID()}`;
    retryMutation.mutate({ txId, idempotencyKey });
  };

  return (
    <section
      aria-label="Bank Gateway Webhook & Settlement Queue"
      className="space-y-4 rounded-[var(--ovds-radius-lg)] border border-[var(--ovds-color-border-subtle)] bg-[var(--ovds-color-surface-elevated)] p-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--ovds-color-border-subtle)] pb-4">
        <div>
          <h1 className="text-lg font-semibold text-[var(--ovds-color-text-primary)]">
            Bank Gateway Settlement & Webhook Reconciliation
          </h1>
          <p className="text-sm text-[var(--ovds-color-text-secondary)]">
            Monitor Telebirr, CBE, and partner bank payment callbacks and double-entry ledger postings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by Bank Gateway"
            value={gateway ?? ''}
            onChange={(e) =>
              setGateway(e.target.value ? (e.target.value as BankGateway) : undefined)
            }
            className="rounded-[var(--ovds-radius-md)] border border-[var(--ovds-color-border-default)] bg-[var(--ovds-color-surface-base)] px-3 py-1.5 text-sm text-[var(--ovds-color-text-primary)]"
          >
            <option value="">All Gateways</option>
            {BankGatewayEnum.options.map((gw) => (
              <option key={gw} value={gw}>
                {gw}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Settlement Status"
            value={status ?? ''}
            onChange={(e) =>
              setStatus(e.target.value ? (e.target.value as SettlementStatus) : undefined)
            }
            className="rounded-[var(--ovds-radius-md)] border border-[var(--ovds-color-border-default)] bg-[var(--ovds-color-surface-base)] px-3 py-1.5 text-sm text-[var(--ovds-color-text-primary)]"
          >
            <option value="">All Statuses</option>
            {SettlementStatusEnum.options.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </header>

      {isLoading && (
        <div className="py-8 text-center text-sm text-[var(--ovds-color-text-secondary)]">
          Loading gateway settlement feed...
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="rounded-[var(--ovds-radius-md)] border border-[var(--ovds-color-danger-border)] bg-[var(--ovds-color-danger-bg)] p-4 text-sm text-[var(--ovds-color-danger-text)]"
        >
          Unable to load bank settlement queue. Verify gateway credentials and retry.
        </div>
      )}

      {data && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--ovds-color-border-subtle)] text-xs uppercase text-[var(--ovds-color-text-secondary)]">
                <th className="py-2.5 pr-4">Gateway / Ref</th>
                <th className="py-2.5 pr-4">Taxpayer TIN</th>
                <th className="py-2.5 pr-4 text-right">Expected (ETB)</th>
                <th className="py-2.5 pr-4 text-right">Received (ETB)</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4">Ledger Journal</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ovds-color-border-subtle)]">
              {data.items.map((tx) => {
                const canRetry =
                  tx.status === 'AMOUNT_MISMATCH' || tx.status === 'MATCHED';
                return (
                  <tr key={tx.id}>
                    <td className="py-3 pr-4">
                      <div className="font-medium text-[var(--ovds-color-text-primary)]">
                        {tx.gateway}
                      </div>
                      <div className="font-mono text-xs text-[var(--ovds-color-text-secondary)]">
                        {tx.externalTxRef}
                      </div>
                    </td>
                    <td className="py-3 pr-4 font-mono text-[var(--ovds-color-text-primary)]">
                      {tx.taxpayerTin}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-[var(--ovds-color-text-primary)]">
                      {tx.expectedAmountEtb}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-[var(--ovds-color-text-primary)]">
                      {tx.receivedAmountEtb}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE_STYLES[tx.status]}`}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-[var(--ovds-color-text-secondary)]">
                      {tx.ledgerJournalId ?? 'Unposted'}
                    </td>
                    <td className="py-3 text-right">
                      {canRetry && (
                        <button
                          type="button"
                          disabled={retryMutation.isPending}
                          onClick={() => handleRetry(tx.id)}
                          className="rounded-[var(--ovds-radius-md)] bg-[var(--ovds-color-brand-primary)] px-3 py-1 text-xs font-medium text-[var(--ovds-color-text-inverse)] hover:opacity-90 disabled:opacity-50"
                        >
                          {retryMutation.isPending ? 'Posting...' : 'Post to Ledger'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
