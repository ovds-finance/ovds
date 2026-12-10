import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@ovds/database';

/** Thin NestJS-aware Prisma service for the ovds-sync app. */
@Injectable()
export class PrismaService
  extends (PrismaClient as new () => InstanceType<typeof PrismaClient>)
  implements OnModuleInit, OnModuleDestroy
{
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
