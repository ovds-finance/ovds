import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JournalEntry } from '../entities/journal-entry.entity.js';
import { JournalEntryStatus } from '../enums.js';import { JournalLine } from '../entities/journal-line.entity.js';
import { LedgerEntry } from '../entities/ledger-entry.entity.js';
import { CreateJournalEntryDto, JournalEntryQueryDto } from '../dtos/index.js';
import { DoubleEntryService } from './double-entry.service.js';

@Injectable()
export class JournalEntryService {
  constructor(
    @InjectRepository(JournalEntry)
    private readonly journalEntryRepository: Repository<JournalEntry>,
    @InjectRepository(JournalLine)
    private readonly journalLineRepository: Repository<JournalLine>,
    @InjectRepository(LedgerEntry)
    private readonly ledgerEntryRepository: Repository<LedgerEntry>,
    private readonly doubleEntryService: DoubleEntryService,
  ) {}

  async create(dto: CreateJournalEntryDto): Promise<JournalEntry> {
    // Validate double-entry
    await this.doubleEntryService.validate(dto.lines);

    const journalEntry = this.journalEntryRepository.create({
      date: dto.date,
      reference: dto.reference,
      description: dto.description,
      status: dto.status || JournalEntryStatus.DRAFT,
      periodId: dto.periodId,
      sourceDocumentId: dto.sourceDocumentId,
      sourceDocumentType: dto.sourceDocumentType,
    });

    const savedEntry = await this.journalEntryRepository.save(journalEntry);

    // Create journal lines
    const lines = dto.lines.map((line) => this.journalLineRepository.create({
      ...line,
      journalEntryId: savedEntry.id,
    }));
    await this.journalLineRepository.save(lines);

    return this.findOne(savedEntry.id);
  }

  async findAll(query: JournalEntryQueryDto): Promise<{ data: JournalEntry[]; total: number; page: number; limit: number }> {
    const { page = 1, limit = 20, sortBy = 'date', sortOrder = 'DESC', ...filters } = query;
    
    const qb = this.journalEntryRepository.createQueryBuilder('entry')
      .leftJoinAndSelect('entry.lines', 'lines')
      .leftJoinAndSelect('lines.account', 'account');

    if (filters.search) {
      qb.andWhere('(entry.reference LIKE :search OR entry.description LIKE :search)', { search: `%${filters.search}%` });
    }
    if (filters.status) {
      qb.andWhere('entry.status = :status', { status: filters.status });
    }
    if (filters.dateFrom) {
      qb.andWhere('entry.date >= :dateFrom', { dateFrom: filters.dateFrom });
    }
    if (filters.dateTo) {
      qb.andWhere('entry.date <= :dateTo', { dateTo: filters.dateTo });
    }
    if (filters.periodId) {
      qb.andWhere('entry.periodId = :periodId', { periodId: filters.periodId });
    }
    if (filters.createdById) {
      qb.andWhere('entry.createdById = :createdById', { createdById: filters.createdById });
    }

    qb.orderBy(`entry.${sortBy}`, sortOrder)
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();
    return { data, total, page, limit };
  }

  async findOne(id: string): Promise<JournalEntry> {
    const entry = await this.journalEntryRepository.findOne({
      where: { id },
      relations: { lines: { account: true }, period: true },
    });
    if (!entry) {
      throw new NotFoundException(`Journal entry with ID ${id} not found`);
    }
    return entry;
  }

  async update(id: string, dto: CreateJournalEntryDto): Promise<JournalEntry> {
    const entry = await this.findOne(id);
    
    if (entry.status !== JournalEntryStatus.DRAFT) {
      throw new BadRequestException('Can only update draft journal entries');
    }

    // Validate double-entry
    await this.doubleEntryService.validate(dto.lines);

    // Update entry
    Object.assign(entry, {
      date: dto.date,
      reference: dto.reference,
      description: dto.description,
      periodId: dto.periodId,
      sourceDocumentId: dto.sourceDocumentId,
      sourceDocumentType: dto.sourceDocumentType,
    });
    await this.journalEntryRepository.save(entry);

    // Delete existing lines and create new ones
    await this.journalLineRepository.delete({ journalEntryId: id });
    const lines = dto.lines.map((line) => this.journalLineRepository.create({
      ...line,
      journalEntryId: id,
    }));
    await this.journalLineRepository.save(lines);

    return this.findOne(id);
  }

  async post(id: string): Promise<JournalEntry> {
    const entry = await this.findOne(id);
    
    if (entry.status === JournalEntryStatus.POSTED) {
      throw new BadRequestException('Journal entry is already posted');
    }

    // Create ledger entries
    await this.doubleEntryService.postToLedger(entry);

    entry.status = JournalEntryStatus.POSTED;
    entry.postedAt = new Date();
    // entry.postedById = userId; // Would come from auth context
    
    return this.journalEntryRepository.save(entry);
  }

  async unpost(id: string): Promise<JournalEntry> {
    const entry = await this.findOne(id);
    
    if (entry.status !== JournalEntryStatus.POSTED) {
      throw new BadRequestException('Only posted entries can be unposted');
    }

    // Reverse ledger entries
    await this.doubleEntryService.reverseFromLedger(entry);

    entry.status = JournalEntryStatus.DRAFT;
    entry.postedAt = null;
    entry.postedById = null;
    
    return this.journalEntryRepository.save(entry);
  }

  async remove(id: string): Promise<void> {
    const entry = await this.findOne(id);
    
    if (entry.status !== JournalEntryStatus.DRAFT) {
      throw new BadRequestException('Can only delete draft journal entries');
    }

    await this.journalLineRepository.delete({ journalEntryId: id });
    await this.journalEntryRepository.softRemove(entry);
  }
}