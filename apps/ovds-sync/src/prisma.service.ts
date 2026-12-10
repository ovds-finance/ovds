import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '@ovds/database';

/** Thin NestJS-aware Prisma service for the ovds-sync app. */
@Injectable()
export class PrismaService
  extends (PrismaClient as new (...args: ConstructorParameters<typeof PrismaClient>) => InstanceType<typeof PrismaClient>)
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    const connectionString = process.env.PRISMA_DATABASE_URL ?? process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('PRISMA_DATABASE_URL (or DATABASE_URL) environment variable is required');
    }
    super({ adapter: new PrismaMariaDb(connectionString) });
  }
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
