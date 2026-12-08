import { PrismaClient } from '../prisma/generated/client';
/**
 * Base PrismaService for type-checking packages that declare it as an
 * injectable. The runtime implementation is in
 * apps/backend/src/common/prisma.service.ts and is registered via NestJS DI.
 *
 * Prisma v7: adapter is passed at runtime; no lifecycle hooks needed here.
 */
export declare class PrismaService extends PrismaClient {
}
//# sourceMappingURL=prisma.service.d.ts.map