import { Injectable } from '@nestjs/common';
import { buildTenantScopedExtension , PrismaClient } from '@ovds/database';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';


type DeploymentMode = 'CLOUD_SAAS' | 'ON_PREMISE_SINGLE' | 'ON_PREMISE_MULTI';

@Injectable()
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export class PrismaService extends (PrismaClient as any) {
  constructor() {
    const connectionString = process.env.PRISMA_DATABASE_URL;
    if (!connectionString) {
      throw new Error('PRISMA_DATABASE_URL environment variable is required');
    }

    super({
      adapter: new PrismaMariaDb(connectionString),
      log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error', 'warn'],
    });

    const deploymentMode = (process.env.DEPLOYMENT_MODE || 'CLOUD_SAAS') as DeploymentMode;

    // Lazy require: tenant-context.middleware injects PrismaService, so a
    // top-level import here creates a cycle that crashes at boot (TDZ).
    const { getTenantContext } = require('./tenant-context.middleware') as typeof import('./tenant-context.middleware');
    const extended = (this as unknown as { $extends: (ext: any) => PrismaClient }).$extends(
      buildTenantScopedExtension(getTenantContext, deploymentMode),
    );

    (extended as unknown as { onModuleInit: () => Promise<void> }).onModuleInit = async () => {
      await extended.$connect();
    };
    (extended as unknown as { onModuleDestroy: () => Promise<void> }).onModuleDestroy = async () => {
      await extended.$disconnect();
    };

    return extended as unknown as PrismaService;
  }
}
