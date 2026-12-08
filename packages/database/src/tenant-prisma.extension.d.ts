import { PrismaClient } from '../prisma/generated/client';
import { type DeploymentMode } from './tenant-extension-builder';
import { getTenantContext, type RequestContext } from './tenant-context.middleware';
import type { TenantMode } from './tenant-scoped';
/**
 * Function that resolves the current request's tenant context.
 * Defaults to the shared AsyncLocalStorage reader, but can be overridden
 * when a different context transport (e.g. a custom NestJS guard) is used.
 */
export type TenantContextResolver = () => RequestContext | undefined;
/**
 * Options for `createTenantExtendedClient`.
 */
export interface CreateTenantExtendedClientOptions {
    /**
     * Deployment mode — when ON_PREMISE_SINGLE, the extension runs in BYPASS
     * mode and never injects companyId, preserving single-tenant performance.
     */
    deploymentMode?: DeploymentMode;
    /**
     * Optional custom context resolver. Defaults to the shared
     * `getTenantContext()` AsyncLocalStorage reader.
     */
    getContext?: TenantContextResolver;
}
/**
 * Build a Prisma client extended with automatic tenant-row-level security.
 *
 * In BYPASS mode (ON_PREMISE_SINGLE) no companyId is injected, allowing a
 * single-tenant database to operate with full performance. In TENANT mode
 * every create/update/delete/read is automatically constrained to the active
 * companyId, making cross-tenant data exfiltration impossible at the query layer.
 *
 * This wraps the shared `buildTenantScopedExtension` factory so that callers
 * get a single, consistent entry point that accepts either a context resolver
 * function or falls back to the default AsyncLocalStorage transport.
 *
 * Usage (NestJS PrismaService):
 *   const base = new PrismaClient({ ... });
 *   const client = createTenantExtendedClient(base, { deploymentMode });
 *   return client as PrismaClient;
 *
 * Usage (standalone / background job):
 *   const base = new PrismaClient({ ... });
 *   const client = createTenantExtendedClient(base, {
 *     deploymentMode: 'CLOUD_OVDS',
 *     getContext: () => myCustomContext,
 *   });
 */
export declare function createTenantExtendedClient(base: PrismaClient, options?: CreateTenantExtendedClientOptions): PrismaClient;
export type { TenantMode };
export type { RequestContext };
export type { DeploymentMode };
export { getTenantContext };
