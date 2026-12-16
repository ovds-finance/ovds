// Test shim for @ovds/database: re-export everything real (enums, utils)
// except PrismaClient, which specs replace with mocks after construction.
export * from '../../database/src/index.ts';
export class PrismaClient {
  readonly stub = true;
  async $connect(): Promise<void> { await Promise.resolve(); }
  async $disconnect(): Promise<void> { await Promise.resolve(); }
}
