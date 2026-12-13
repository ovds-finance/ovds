import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FiscalPeriod } from '../entities/fiscal-period.entity.js';
import { JournalEntry } from '../entities/journal-entry.entity.js';
import { JournalEntryStatus } from '../enums.js';

@Injectable()
export class PeriodCloseService {
  constructor(
    @InjectRepository(FiscalPeriod)
    private readonly periodRepository: Repository<FiscalPeriod>,
    @InjectRepository(JournalEntry)
    private readonly journalEntryRepository: Repository<JournalEntry>,
  ) {}

  async getPeriods(companyId: string): Promise<FiscalPeriod[]> {
    return this.periodRepository.find({
      where: { companyId },
      order: { startDate: 'DESC' },
    });
  }

  async createPeriod(data: { name: string; startDate: Date; endDate: Date; companyId: string }): Promise<FiscalPeriod> {
    // Check for overlapping periods
    const overlapping = await this.periodRepository.findOne({
      where: {
        companyId: data.companyId,
        startDate: data.startDate,
        endDate: data.endDate,
      },
    });

    if (overlapping) {
      throw new BadRequestException('Period overlaps with existing period');
    }

    const period = this.periodRepository.create(data);
    return this.periodRepository.save(period);
  }

  async lockPeriod(periodId: string, _userId: string): Promise<FiscalPeriod> {
    const period = await this.periodRepository.findOne({ where: { id: periodId } });
    if (!period) {
      throw new NotFoundException(`Period ${periodId} not found`);
    }

    if (period.isClosed) {
      throw new BadRequestException('Cannot lock a closed period');
    }

    period.isLocked = true;
    return this.periodRepository.save(period);
  }

  async unlockPeriod(periodId: string): Promise<FiscalPeriod> {
    const period = await this.periodRepository.findOne({ where: { id: periodId } });
    if (!period) {
      throw new NotFoundException(`Period ${periodId} not found`);
    }

    if (period.isClosed) {
      throw new BadRequestException('Cannot unlock a closed period');
    }

    period.isLocked = false;
    return this.periodRepository.save(period);
  }

  async closePeriod(periodId: string, userId: string): Promise<FiscalPeriod> {
    const period = await this.periodRepository.findOne({ where: { id: periodId } });
    if (!period) {
      throw new NotFoundException(`Period ${periodId} not found`);
    }

    if (period.isClosed) {
      throw new BadRequestException('Period is already closed');
    }

    // Check for unposted journal entries
    const unpostedCount = await this.journalEntryRepository.count({
      where: {
        periodId,
        status: JournalEntryStatus.DRAFT,
      },
    });

    if (unpostedCount > 0) {
      throw new BadRequestException(`Cannot close period: ${unpostedCount} unposted journal entries exist`);
    }

    period.isClosed = true;
    period.isLocked = true;
    period.closedById = userId;
    period.closedAt = new Date();

    return this.periodRepository.save(period);
  }

  async reopenPeriod(periodId: string, _userId: string): Promise<FiscalPeriod> {
    const period = await this.periodRepository.findOne({ where: { id: periodId } });
    if (!period) {
      throw new NotFoundException(`Period ${periodId} not found`);
    }

    if (!period.isClosed) {
      throw new BadRequestException('Period is not closed');
    }

    // In production, this would require special authorization
    period.isClosed = false;
    period.isLocked = false;
    period.closedById = null;
    period.closedAt = null;

    return this.periodRepository.save(period);
  }

  async getPeriodStatus(periodId: string): Promise<{ isLocked: boolean; isClosed: boolean; unpostedEntries: number }> {
    const period = await this.periodRepository.findOne({ where: { id: periodId } });
    if (!period) {
      throw new NotFoundException(`Period ${periodId} not found`);
    }

    const unpostedEntries = await this.journalEntryRepository.count({
      where: {
        periodId,
        status: JournalEntryStatus.DRAFT,
      },
    });

    return {
      isLocked: period.isLocked,
      isClosed: period.isClosed,
      unpostedEntries,
    };
  }
}