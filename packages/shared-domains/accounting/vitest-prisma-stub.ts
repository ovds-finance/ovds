// Test shim for @ovds/database: re-export everything real (enums, utils)
// except PrismaClient, which specs replace with mocks after construction.
// Constructing a real Prisma 7 client requires a driver adapter and
// throws in unit tests (see apps/backend specs, which mock PrismaService).
export * from '../../database/src/index.ts';
export class PrismaClient {
  readonly stub = true;
}
