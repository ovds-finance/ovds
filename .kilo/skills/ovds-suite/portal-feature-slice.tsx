import React, { useState } from 'react';
import {
  useQuery,
  useMutation,
  useQueryClient,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { z } from 'zod';
// Replace with the exact generated schema & DTO exported from @ovds/contracts
// import { InvoiceSchema, CreateInvoiceSchema, type InvoiceDto, type CreateInvoiceDto } from '@ovds/contracts';
// import { Button, Card, Badge, Table, Spinner, Alert } from '@ovds/ui';

/**
 * Example contract placeholders — replace with imports from '@ovds/contracts'
 */
export const ExampleRecordSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string(),
  referenceNumber: z.string(),
  status: z.enum(['DRAFT', 'POSTED', 'VOIDED']),
  totalAmountFormatted: z.string(), // Pre-formatted decimal string from backend
  createdAt: z.string(),
});

export type ExampleRecordDto = z.infer<typeof ExampleRecordSchema>;

export const CreateExampleRecordSchema = z.object({
  referenceNumber: z.string().min(1, 'Reference number is required'),
  amountDecimal: z.string().regex(/^\d+(\.\d{1,4})?$/, 'Up to 4 decimal places'),
});

export type CreateExampleRecordDto = z.infer<typeof CreateExampleRecordSchema>;

/**
 * 1. Tenant- and Portal-Scoped TanStack Query Key Factory
 * Prevents cross-tenant or cross-portal cache collisions across :5174, :4200, :4201, :4202, :4203, :4204
 */
export interface PortalScope {
  portalId: 'frontend' | 'portal' | 'ovds-mor' | 'bank' | 'external-auditor' | 'developer';
  tenantId: string;
}

export const exampleDomainKeys = {
  all: (scope: PortalScope) => ['ovds', scope.portalId, scope.tenantId, 'example-domain'] as const,
  lists: (scope: PortalScope) => [...exampleDomainKeys.all(scope), 'list'] as const,
  list: (scope: PortalScope, filters: Record<string, unknown>) =>
    [...exampleDomainKeys.lists(scope), filters] as const,
  details: (scope: PortalScope) => [...exampleDomainKeys.all(scope), 'detail'] as const,
  detail: (scope: PortalScope, id: string) => [...exampleDomainKeys.details(scope), id] as const,
};

/**
 * 2. Typed API Fetcher Client (Injected auth/tenant headers)
 */
export interface OvdsApiClient {
  get<T>(path: string, params?: Record<string, unknown>): Promise<T>;
  post<T>(path: string, body: unknown): Promise<T>;
}

/**
 * 3. Data-Access Hooks (packages/features/<domain>/data-access)
 */
export function useExampleRecords(
  client: OvdsApiClient,
  scope: PortalScope,
  filters: { status?: string; page?: number } = {},
  options?: Omit<UseQueryOptions<ExampleRecordDto[]>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: exampleDomainKeys.list(scope, filters),
    queryFn: async () => {
      const raw = await client.get<unknown>('/api/v1/example-records', filters);
      return z.array(ExampleRecordSchema).parse(raw);
    },
    enabled: Boolean(scope.tenantId),
    ...options,
  });
}

export function useCreateExampleRecord(client: OvdsApiClient, scope: PortalScope) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateExampleRecordDto) => {
      const validated = CreateExampleRecordSchema.parse(input);
      const raw = await client.post<unknown>('/api/v1/example-records', validated);
      return ExampleRecordSchema.parse(raw);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: exampleDomainKeys.lists(scope) });
    },
  });
}

/**
 * 4. Portal-Agnostic Feature Component (packages/features/<domain>/ui)
 * Uses Tailwind CSS utility classes backed by @ovds/design-tokens CSS variables (no raw hex values).
 */
export interface ExampleRecordPanelProps {
  client: OvdsApiClient;
  scope: PortalScope;
  canCreate?: boolean;
}

export function ExampleRecordPanel({
  client,
  scope,
  canCreate = false,
}: ExampleRecordPanelProps) {
  const [statusFilter, setStatusFilter] = useState<string>('');
  const { data, isLoading, isError, error } = useExampleRecords(client, scope, {
    status: statusFilter || undefined,
  });
  const createMutation = useCreateExampleRecord(client, scope);

  return (
    <section className="rounded-lg border border-border bg-surface p-6 text-foreground shadow-sm">
      <header className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Fiscal Records</h2>
          <p className="text-sm text-muted-foreground">
            Tenant: <span className="font-mono">{scope.tenantId}</span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground"
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="POSTED">Posted</option>
            <option value="VOIDED">Voided</option>
          </select>

          {canCreate && (
            <button
              type="button"
              disabled={createMutation.isPending}
              onClick={() =>
                createMutation.mutate({
                  referenceNumber: `REF-${Date.now()}`,
                  amountDecimal: '100.0000',
                })
              }
              className="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {createMutation.isPending ? 'Submitting...' : 'New Record'}
            </button>
          )}
        </div>
      </header>

      {isLoading && (
        <div className="py-8 text-center text-sm text-muted-foreground">Loading records...</div>
      )}

      {isError && (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error instanceof Error ? error.message : 'Failed to load records'}
        </div>
      )}

      {data && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 font-medium">Reference</th>
                <th className="py-2 font-medium">Status</th>
                <th className="py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.map((row) => (
                <tr key={row.id} className="hover:bg-muted/40">
                  <td className="py-2.5 font-mono text-xs">{row.referenceNumber}</td>
                  <td className="py-2.5">
                    <span className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
                      {row.status}
                    </span>
                  </td>
                  <td className="py-2.5 text-right font-mono">{row.totalAmountFormatted}</td>
                </tr>
              ))}
              {data.length === 0 && (
                <tr>
                  <td colSpan={3} className="py-6 text-center text-muted-foreground">
                    No records found for this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
