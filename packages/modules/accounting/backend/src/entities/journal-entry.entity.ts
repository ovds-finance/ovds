import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, Index, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { JournalEntryStatus } from '../enums.js';
import { FiscalPeriod } from './fiscal-period.entity.js';
import { JournalLine } from './journal-line.entity.js';
import { LedgerEntry } from './ledger-entry.entity.js';

@Entity('journal_entry')
@Index(['companyId'])
@Index(['periodId'])
@Index(['status'])
@Index(['date'])
@Index(['reference'])
export class JournalEntry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'date' })
  date: Date;

  @Column({ length: 100 })
  reference: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'enum', enum: JournalEntryStatus, default: JournalEntryStatus.DRAFT })
  status: JournalEntryStatus;

  @Column({ type: 'uuid', nullable: true })
  periodId: string;

  @Column({ type: 'uuid', nullable: true })
  companyId: string;

  @Column({ type: 'uuid', nullable: true })
  createdById: string;

  @Column({ type: 'uuid', nullable: true })
  postedById: string | null;

  @Column({ type: 'timestamp', nullable: true })
  postedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  sourceDocumentId: string;

  @Column({ length: 50, nullable: true })
  sourceDocumentType: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Relations
  @ManyToOne(() => FiscalPeriod, (period) => period.journalEntries)
  @JoinColumn({ name: 'periodId' })
  period: FiscalPeriod;

  @OneToMany(() => JournalLine, (line) => line.journalEntry)
  lines: JournalLine[];

  @OneToMany(() => LedgerEntry, (entry) => entry.journalEntry)
  ledgerEntries: LedgerEntry[];
}