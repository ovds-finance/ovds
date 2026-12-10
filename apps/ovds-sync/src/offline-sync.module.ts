import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { LedgerModule, PRISMA_CLIENT } from '@ovds/ledger';
import { createM2mAuthModule } from '@ovds/shared-domains/infra';

import { OfflineSyncProcessor } from './offline-sync.processor';
import { PrismaModule } from './prisma.module';
import { SyncController } from './sync.controller';

// The ingest zone authenticates machine callers against the m2m_api_key table
// through the shared guard, so ovds-sync and cloud-api can never drift on how a
// key is read, hashed, or scoped.
const m2mAuth = createM2mAuthModule({ prismaToken: PRISMA_CLIENT as string | symbol });

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    PrismaModule,
    LedgerModule,
    m2mAuth.module,
  ],
  controllers: [SyncController],
  providers: [OfflineSyncProcessor],
})
export class OfflineSyncModule {}
