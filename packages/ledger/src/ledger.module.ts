import { Module } from '@nestjs/common';
import { LedgerEngineService } from './domain/ledger-engine.service';
import { SectorPostingService } from './domain/sector-posting.service';

@Module({
  providers: [LedgerEngineService, SectorPostingService],
  exports: [LedgerEngineService, SectorPostingService],
})
export class LedgerModule {}