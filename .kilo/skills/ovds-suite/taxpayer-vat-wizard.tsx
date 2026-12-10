import React, { useMemo, useState } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { z } from 'zod';
// Boundary-safe imports only (portal app on port 4200):
// Never import @ovds/tax-engine, @ovds/ledger, or @ovds/database here.
import {
  VatDeclarationDraftSchema,
  VatDeclarationSubmissionSchema,
  type VatDeclarationDraft,
} from '@ovds/contracts';

/**
 * Portal-scoped TanStack Query keys for Taxpayer Self-Service (`apps/portal`, port 4200).
 */
export const taxpayerVatKeys = {
  all: (tenantId: string): QueryKey => ['portal', tenantId, 'vat-declarations'],
  draft: (tenantId: string, taxPeriod: string): QueryKey => [
    ...taxpayerVatKeys.all(tenantId),
    'draft',
    taxPeriod,
  ],
};

export interface TaxpayerVatApiClient {
  fetchDraft(tenantId: string, taxPeriod: string): Promise<VatDeclarationDraft>;
  submitDeclaration(
    tenantId: string,
    payload: z.infer<typeof VatDeclarationSubmissionSchema>,
    idempotencyKey: string,
  ): Promise<{ declarationId: string; paymentReference: string; status: 'SUBMITTED' }>;
}

const PortalSubmissionFormSchema = z.object({
  taxPeriod: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Period must be YYYY-MM'),
  declareZeroReturn: z.boolean().default(false),
  attestAccuracy: z.literal(true, {
    errorMap: () => ({ message: 'Taxpayer declaration attestation is required' }),
  }),
});

export interface TaxpayerVatWizardProps {
  tenantId: string;
  tin: string;
  taxPeriod: string;
  api: TaxpayerVatApiClient;
}

/**
 * Taxpayer Self-Service VAT Declaration Wizard (`packages/features/taxpayer-vat`).
 * Consumed by `apps/portal` (port 4200). Uses `@ovds/design-tokens` CSS variables
 * and relies on the server-side `declaration` + `tax-engine` packages for authoritative VAT math.
 */
export function TaxpayerVatWizard({
  tenantId,
  tin,
  taxPeriod,
  api,
}: TaxpayerVatWizardProps): React.ReactElement {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [declareZeroReturn, setDeclareZeroReturn] = useState(false);
  const [attestAccuracy, setAttestAccuracy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [receiptResult, setReceiptResult] = useState<{
    declarationId: string;
    paymentReference: string;
  } | null>(null);

  const draftQuery = useQuery({
    queryKey: taxpayerVatKeys.draft(tenantId, taxPeriod),
    queryFn: async () => {
      const raw = await api.fetchDraft(tenantId, taxPeriod);
      return VatDeclarationDraftSchema.parse(raw);
    },
    staleTime: 60_000,
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      const validated = PortalSubmissionFormSchema.safeParse({
        taxPeriod,
        declareZeroReturn,
        attestAccuracy,
      });
      if (!validated.success) {
        throw new Error(validated.error.issues[0]?.message ?? 'Invalid declaration input');
      }

      const payload = VatDeclarationSubmissionSchema.parse({
        tenantId,
        tin,
        taxPeriod: validated.data.taxPeriod,
        declareZeroReturn: validated.data.declareZeroReturn,
        attestedAt: new Date().toISOString(),
      });

      const idempotencyKey = `vat-submit:${tenantId}:${taxPeriod}:${crypto.randomUUID()}`;
      return api.submitDeclaration(tenantId, payload, idempotencyKey);
    },
    onSuccess: (res) => {
      setFormError(null);
      setReceiptResult({
        declarationId: res.declarationId,
        paymentReference: res.paymentReference,
      });
      void queryClient.invalidateQueries({
        queryKey: taxpayerVatKeys.all(tenantId),
      });
    },
    onError: (err: Error) => {
      setFormError(err.message);
    },
  });

  const stepLabels = useMemo(
    () => [
      { id: 1 as const, label: '1. Review Fiscal Invoices' },
      { id: 2 as const, label: '2. Verify VAT Summary' },
      { id: 3 as const, label: '3. Attest & File' },
    ],
    [],
  );

  if (draftQuery.isLoading) {
    return (
      <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-6 text-sm text-[var(--color-text-muted)]">
        Loading pre-populated VAT return for {taxPeriod}...
      </div>
    );
  }

  if (draftQuery.isError || !draftQuery.data) {
    return (
      <div
        role="alert"
        className="rounded-[var(--radius-md)] border border-[var(--color-status-danger)] bg-[var(--color-surface-card)] p-6 text-sm text-[var(--color-status-danger)]"
      >
        Unable to load VAT declaration draft. Please retry or verify fiscal sync status.
      </div>
    );
  }

  const draft = draftQuery.data;

  return (
    <section
      aria-label="Taxpayer VAT Declaration Wizard"
      className="space-y-6 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-6 shadow-[var(--shadow-sm)]"
    >
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border-subtle)] pb-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Monthly VAT Return — {taxPeriod}
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            TIN: <span className="font-mono">{tin}</span> · Pre-filled from synced fiscal receipts
          </p>
        </div>
        <nav aria-label="Declaration steps" className="flex gap-2">
          {stepLabels.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-medium transition ${
                step === s.id
                  ? 'bg-[var(--color-brand-primary)] text-[var(--color-text-on-brand)]'
                  : 'bg-[var(--color-surface-muted)] text-[var(--color-text-secondary)]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </nav>
      </header>

      {receiptResult ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-status-success)] bg-[var(--color-surface-muted)] p-5">
          <h3 className="text-base font-semibold text-[var(--color-text-primary)]">
            VAT Declaration Submitted
          </h3>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Declaration ID: <span className="font-mono">{receiptResult.declarationId}</span>
          </p>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Telebirr / CBE Payment Reference:{' '}
            <span className="font-mono font-semibold">{receiptResult.paymentReference}</span>
          </p>
        </div>
      ) : (
        <>
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] p-4">
                  <span className="text-xs text-[var(--color-text-muted)]">Synced Sales Invoices</span>
                  <p className="mt-1 font-mono text-xl font-semibold text-[var(--color-text-primary)]">
                    {draft.salesInvoiceCount}
                  </p>
                </div>
                <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] p-4">
                  <span className="text-xs text-[var(--color-text-muted)]">
                    Creditable Purchase Invoices
                  </span>
                  <p className="mt-1 font-mono text-xl font-semibold text-[var(--color-text-primary)]">
                    {draft.purchaseInvoiceCount}
                  </p>
                </div>
                <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] p-4">
                  <span className="text-xs text-[var(--color-text-muted)]">
                    Pending Offline Sync Receipts
                  </span>
                  <p className="mt-1 font-mono text-xl font-semibold text-[var(--color-text-primary)]">
                    {draft.pendingSyncCount}
                  </p>
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
                <input
                  type="checkbox"
                  checked={declareZeroReturn}
                  onChange={(e) => setDeclareZeroReturn(e.target.checked)}
                />
                File as Nil / Zero Return (no taxable supplies or input credits in {taxPeriod})
              </label>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="rounded-[var(--radius-sm)] bg-[var(--color-brand-primary)] px-4 py-2 text-sm font-medium text-[var(--color-text-on-brand)]"
                >
                  Continue to VAT Summary
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <dl className="divide-y divide-[var(--color-border-subtle)] rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
                <div className="flex justify-between px-4 py-3 text-sm">
                  <dt className="text-[var(--color-text-secondary)]">Total Output VAT (15%)</dt>
                  <dd className="font-mono font-medium text-[var(--color-text-primary)]">
                    {declareZeroReturn ? '0.00' : draft.outputVatEtb} ETB
                  </dd>
                </div>
                <div className="flex justify-between px-4 py-3 text-sm">
                  <dt className="text-[var(--color-text-secondary)]">Deductible Input VAT</dt>
                  <dd className="font-mono font-medium text-[var(--color-text-primary)]">
                    {declareZeroReturn ? '0.00' : draft.inputVatEtb} ETB
                  </dd>
                </div>
                <div className="flex justify-between bg-[var(--color-surface-muted)] px-4 py-3 text-sm font-semibold">
                  <dt className="text-[var(--color-text-primary)]">Net VAT Payable / (Credit)</dt>
                  <dd className="font-mono text-[var(--color-text-primary)]">
                    {declareZeroReturn ? '0.00' : draft.netVatPayableEtb} ETB
                  </dd>
                </div>
              </dl>

              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] px-4 py-2 text-sm text-[var(--color-text-secondary)]"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="rounded-[var(--radius-sm)] bg-[var(--color-brand-primary)] px-4 py-2 text-sm font-medium text-[var(--color-text-on-brand)]"
                >
                  Proceed to Attestation
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <label className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)] p-4 text-sm text-[var(--color-text-primary)]">
                <input
                  type="checkbox"
                  checked={attestAccuracy}
                  onChange={(e) => setAttestAccuracy(e.target.checked)}
                  className="mt-1"
                />
                <span>
                  I declare under Ethiopian Tax Administration Proclamation rules that the figures
                  in this VAT return for period {taxPeriod} are true, complete, and backed by
                  valid fiscal receipts.
                </span>
              </label>

              {formError && (
                <p role="alert" className="text-xs text-[var(--color-status-danger)]">
                  {formError}
                </p>
              )}

              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] px-4 py-2 text-sm text-[var(--color-text-secondary)]"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={!attestAccuracy || submitMutation.isPending}
                  onClick={() => submitMutation.mutate()}
                  className="rounded-[var(--radius-sm)] bg-[var(--color-brand-primary)] px-5 py-2 text-sm font-medium text-[var(--color-text-on-brand)] disabled:opacity-50"
                >
                  {submitMutation.isPending ? 'Submitting Return...' : 'Submit VAT Declaration'}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
