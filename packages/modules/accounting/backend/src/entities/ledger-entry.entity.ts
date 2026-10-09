import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Index, CreateDateColumn } from 'typeorm';
import { JournalEntry } from './journal-entry.entity.js';
import { Account } from './account.entity.js';

@Entity('ledger_entry')
@Index(['journalEntryId'])
@Index(['accountId'])
@Index(['date'])
@Index(['costCenterId'])
export class LedgerEntry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  journalEntryId: string;

  @Column({ type: 'uuid' })
  accountId: string;

  @Column({ type: 'date' })
  date: Date;

  @Column({ type: 'decimal', precision: 18, scale: 2, default: 0 })
  debit: number;

  @Column({ type: 'decimal', precision: 18, scale: 2, default: 0 })
  credit: number;

  @Column({ type: 'decimal', precision: 18, scale: 2, default: 0 })
  balance: number;

  @Column({ type: 'uuid', nullable: true })
  costCenterId: string;

  @CreateDateColumn()
  createdAt: Date;

  // Relations
  @ManyToOne(() => JournalEntry, (entry) => entry.ledgerEntries)
  @JoinColumn({ name: 'journalEntryId' })
  journalEntry: JournalEntry;

  @ManyToOne(() => Account, (account) => account.ledgerEntries)
  @JoinColumn({ name: 'accountId' })
  account: Account;
}