import type { RequestContext } from './tenant-context.middleware';
export type DeploymentMode = 'CLOUD_SAAS' | 'ON_PREMISE_SINGLE' | 'ON_PREMISE_MULTI';
/**
 * Build a PrismaClient `$extends` query interceptor that enforces tenant
 * scoping for every model operation.
 *
 * This factory is shared between:
 *   - `PrismaService` in apps/backend/src/common/prisma.service.ts
 *   - `TenantPrismaClient` in packages/database/src/tenant-prisma.client.ts
 *
 * Using a single source of truth for the extension logic guarantees that
 * multi-tenant isolation behavior stays consistent across the entire
 * codebase and prevents one implementation from drifting.
 */
export declare function buildTenantScopedExtension(getContext: () => RequestContext | undefined, deploymentMode: DeploymentMode): {
    query: {
        $allModels: {
            $allOperations({ model, operation, args, query }: any): Promise<any>;
        };
    };
};
//# sourceMappingURL=tenant-extension-builder.d.ts.map