// Reference Slice: packages/features/developer-oidc/src/DeveloperOidcConsole.tsx
// Consumed by: apps/developer (Port 4204) — Invite-Only Developer Portal (OIDC)
// Rules:
//   - Strict portal isolation: query keys scoped to ['developer', tenantId, ...]
//   - Invite-only OIDC client & webhook credential management validated via @ovds/contracts
//   - Client secrets are shown once upon creation/rotation and never persisted in query cache
//   - Styling exclusively via Tailwind CSS + @ovds/design-tokens CSS variables

import React, { useState } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { z } from 'zod';

// ---------------------------------------------------------------------------
// 1. Zod Schemas (Import from @ovds/contracts in production)
// ---------------------------------------------------------------------------

export const OidcScopeSchema = z.enum([
  'openid',
  'profile',
  'ovds.invoices.write',
  'ovds.declarations.read',
  'ovds.receipts.sync',
  'ovds.webhooks.receive',
]);

export const OidcClientSummarySchema = z.object({
  clientId: z.string(),
  applicationName: z.string(),
  environment: z.enum(['SANDBOX', 'PRODUCTION_CERTIFIED']),
  redirectUris: z.array(z.string().url()),
  allowedScopes: z.array(OidcScopeSchema),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'PENDING_CERTIFICATION']),
  lastRotatedAt: z.string().datetime(),
});

export const DeveloperWorkspaceSchema = z.object({
  inviteStatus: z.enum(['INVITED_ACTIVE', 'CERTIFICATION_REVIEW']),
  organizationName: z.string(),
  clients: z.array(OidcClientSummarySchema),
});

export const RegisterOidcClientInputSchema = z.object({
  applicationName: z.string().min(3).max(80),
  environment: z.enum(['SANDBOX', 'PRODUCTION_CERTIFIED']),
  redirectUris: z.array(z.string().url()).min(1).max(5),
  allowedScopes: z.array(OidcScopeSchema).min(1),
});

export const OidcSecretRotationResponseSchema = z.object({
  clientId: z.string(),
  oneTimeClientSecret: z.string(),
  rotatedAt: z.string().datetime(),
});

export type DeveloperWorkspace = z.infer<typeof DeveloperWorkspaceSchema>;
export type RegisterOidcClientInput = z.infer<typeof RegisterOidcClientInputSchema>;
export type OidcSecretRotationResponse = z.infer<
  typeof OidcSecretRotationResponseSchema
>;

// ---------------------------------------------------------------------------
// 2. Portal-Scoped TanStack Query Key Factory ('developer')
// ---------------------------------------------------------------------------

export const developerOidcKeys = {
  all: ['developer'] as const,
  tenant: (tenantId: string) => [...developerOidcKeys.all, tenantId] as const,
  workspace: (tenantId: string) =>
    [...developerOidcKeys.tenant(tenantId), 'oidc-workspace'] as const,
};

// ---------------------------------------------------------------------------
// 3. Typed API Client & Hooks
// ---------------------------------------------------------------------------

async function fetchDeveloperWorkspace(
  tenantId: string,
  accessToken: string,
): Promise<DeveloperWorkspace> {
  const response = await fetch('/api/v1/developer/oidc/workspace', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'X-Tenant-ID': tenantId,
      'X-Portal-Context': 'developer',
    },
  });

  if (!response.ok) {
    throw new Error(`Developer OIDC workspace query failed (${response.status})`);
  }

  return DeveloperWorkspaceSchema.parse(await response.json());
}

export function useDeveloperWorkspace(
  tenantId: string,
  accessToken: string,
): UseQueryResult<DeveloperWorkspace, Error> {
  return useQuery({
    queryKey: developerOidcKeys.workspace(tenantId),
    queryFn: () => fetchDeveloperWorkspace(tenantId, accessToken),
    enabled: Boolean(tenantId && accessToken),
    staleTime: 30_000,
  });
}

export function useRotateOidcSecret(tenantId: string, accessToken: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (clientId: string) => {
      const idempotencyKey = `dev-oidc-rotate-${clientId}-${Date.now()}`;
      const response = await fetch(
        `/api/v1/developer/oidc/clients/${encodeURIComponent(clientId)}/rotate-secret`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'X-Tenant-ID': tenantId,
            'X-Portal-Context': 'developer',
            'Idempotency-Key': idempotencyKey,
          },
        },
      );

      if (!response.ok) {
        throw new Error(`OIDC secret rotation failed (${response.status})`);
      }

      return OidcSecretRotationResponseSchema.parse(await response.json());
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: developerOidcKeys.tenant(tenantId),
      });
    },
  });
}

export function useRegisterOidcClient(tenantId: string, accessToken: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: RegisterOidcClientInput) => {
      const validated = RegisterOidcClientInputSchema.parse(input);
      const idempotencyKey = `dev-oidc-create-${tenantId}-${validated.applicationName}`;

      const response = await fetch('/api/v1/developer/oidc/clients', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
          'X-Tenant-ID': tenantId,
          'X-Portal-Context': 'developer',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(validated),
      });

      if (!response.ok) {
        throw new Error(`OIDC client creation failed (${response.status})`);
      }

      return OidcSecretRotationResponseSchema.parse(await response.json());
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: developerOidcKeys.tenant(tenantId),
      });
    },
  });
}

// ---------------------------------------------------------------------------
// 4. Component (Design-Token Styled)
// ---------------------------------------------------------------------------

export interface DeveloperOidcConsoleProps {
  tenantId: string;
  accessToken: string;
}

export const DeveloperOidcConsole: React.FC<DeveloperOidcConsoleProps> = ({
  tenantId,
  accessToken,
}) => {
  const [appName, setAppName] = useState('');
  const [redirectUri, setRedirectUri] = useState('');
  const [ephemeralSecret, setEphemeralSecret] =
    useState<OidcSecretRotationResponse | null>(null);

  const { data, isLoading, isError, error } = useDeveloperWorkspace(
    tenantId,
    accessToken,
  );
  const createMutation = useRegisterOidcClient(tenantId, accessToken);
  const rotateMutation = useRotateOidcSecret(tenantId, accessToken);

  if (isLoading) {
    return (
      <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-6 text-sm text-[var(--color-text-muted)]">
        Loading invite-only Developer OIDC workspace...
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="rounded-[var(--radius-md)] border border-[var(--color-status-danger)] bg-[var(--color-surface-danger-subtle)] p-4 text-sm text-[var(--color-status-danger)]"
      >
        {error.message}
      </div>
    );
  }

  const handleCreateClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appName.trim() || !redirectUri.trim()) {
      return;
    }

    createMutation.mutate(
      {
        applicationName: appName.trim(),
        environment: 'SANDBOX',
        redirectUris: [redirectUri.trim()],
        allowedScopes: ['openid', 'ovds.invoices.write', 'ovds.receipts.sync'],
      },
      {
        onSuccess: (created) => {
          setEphemeralSecret(created);
          setAppName('');
          setRedirectUri('');
        },
      },
    );
  };

  return (
    <section className="space-y-6 rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] p-6 shadow-[var(--shadow-sm)]">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border-subtle)] pb-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
            OVDS Developer OIDC &amp; API Credentials
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            {data?.organizationName} · Status: {data?.inviteStatus}
          </p>
        </div>
      </header>

      {/* One-Time Ephemeral Secret Banner (never stored in TanStack Query cache) */}
      {ephemeralSecret && (
        <div
          role="status"
          className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-status-warning)] bg-[var(--color-surface-warning-subtle)] p-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--color-status-warning)]">
              One-Time Client Secret for {ephemeralSecret.clientId} (Copy now — shown once)
            </span>
            <button
              type="button"
              onClick={() => setEphemeralSecret(null)}
              className="text-xs underline text-[var(--color-text-primary)]"
            >
              Dismiss
            </button>
          </div>
          <pre className="overflow-x-auto rounded-[var(--radius-sm)] bg-[var(--color-surface-primary)] p-2.5 font-mono text-xs text-[var(--color-text-primary)]">
            {ephemeralSecret.oneTimeClientSecret}
          </pre>
        </div>
      )}

      {/* Registered OIDC Clients */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--color-border-subtle)] text-xs uppercase text-[var(--color-text-muted)]">
              <th className="py-2.5 pr-4">Application</th>
              <th className="py-2.5 pr-4">Client ID</th>
              <th className="py-2.5 pr-4">Environment</th>
              <th className="py-2.5 pr-4">Scopes</th>
              <th className="py-2.5 text-right">Credentials</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border-subtle)]">
            {data?.clients.map((client) => (
              <tr key={client.clientId}>
                <td className="py-3 pr-4 font-medium text-[var(--color-text-primary)]">
                  {client.applicationName}
                </td>
                <td className="py-3 pr-4 font-mono text-xs text-[var(--color-text-muted)]">
                  {client.clientId}
                </td>
                <td className="py-3 pr-4 text-xs text-[var(--color-text-primary)]">
                  {client.environment}
                </td>
                <td className="py-3 pr-4 font-mono text-xs text-[var(--color-text-muted)]">
                  {client.allowedScopes.join(', ')}
                </td>
                <td className="py-3 text-right">
                  <button
                    type="button"
                    disabled={rotateMutation.isPending}
                    onClick={() =>
                      rotateMutation.mutate(client.clientId, {
                        onSuccess: (rotated) => setEphemeralSecret(rotated),
                      })
                    }
                    className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] px-3 py-1 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-card)]"
                  >
                    Rotate Secret
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Register Sandbox OIDC Client */}
      <form
        onSubmit={handleCreateClient}
        className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-4 sm:grid-cols-3"
      >
        <input
          type="text"
          value={appName}
          onChange={(e) => setAppName(e.target.value)}
          placeholder="ERP / POS Integration Name"
          className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-3 py-2 text-sm text-[var(--color-text-primary)]"
        />
        <input
          type="url"
          value={redirectUri}
          onChange={(e) => setRedirectUri(e.target.value)}
          placeholder="https://erp.example.et/oauth/callback"
          className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-3 py-2 font-mono text-sm text-[var(--color-text-primary)]"
        />
        <button
          type="submit"
          disabled={createMutation.isPending || !appName.trim() || !redirectUri.trim()}
          className="rounded-[var(--radius-sm)] bg-[var(--color-brand-primary)] px-4 py-2 text-xs font-medium text-[var(--color-text-on-brand)] disabled:opacity-50"
        >
          {createMutation.isPending ? 'Registering...' : 'Create Sandbox OIDC Client'}
        </button>
      </form>
    </section>
  );
};
