// apps/shared-domains/infra/src/schema-router.ts
import { PrismaClient } from '@ovds/database';

export const createSchemaIsolatedClient = (tenantSchemaName: string): PrismaClient => {
  const base = new PrismaClient();
  return base.$extends({
    query: {
      $allModels: {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        async $allOperations({ model, operation, args, query: _query }: { model: string; operation: string; args: Record<string, unknown>; query: (args: Record<string, unknown>) => Promise<unknown> }) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          return base.$transaction(async (tx: any) => {
            await tx.$executeRawUnsafe(`SET LOCAL search_path TO "${tenantSchemaName}", public;`);
            return tx[model][operation](args);
          });
        }
      }
    }
  }) as PrismaClient;
};
