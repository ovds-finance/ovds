import { PrismaClient } from '../prisma/generated/client';
export type DeploymentMode = 'CLOUD_OVDS' | 'ON_PREMISE_SINGLE' | 'ON_PREMISE_MULTI';
export interface TenantPrismaClientOptions {
    deploymentMode?: DeploymentMode;
}
/**
 * TenantPrismaClient — shared multi-tenant Prisma client extension.
 *
 * Wraps PrismaClient with automatic tenant scoping via `$extends`:
 *   - Read queries filtered by `companyId`
 *   - Create mutations stamped with `companyId`
 *   - Update/delete mutations scoped to `companyId`
 *
 * This is the shared package version intended for use across multiple
 * NestJS apps (backend, cloud-api, portal, ovds-mor, ovds-sync) without coupling to Nest DI.
 *
 * For NestJS-specific lifecycle wiring, use apps/backend/src/common/prisma.service.ts.
 */
export declare class TenantPrismaClient extends PrismaClient {
    private readonly deploymentMode;
    constructor(options?: TenantPrismaClientOptions);
    /**
     * Convenience accessor that reads the current request's tenant context
     * and returns a tenant-scoped client. Falls back to the raw client when
     * no context is available (e.g., background jobs, system operations).
     */
    get scoped(): TenantPrismaClient;
}
