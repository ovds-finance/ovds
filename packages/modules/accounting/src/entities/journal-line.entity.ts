import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Index, CreateDateColumn } from 'typeorm';
import { JournalEntry } from './journal-entry.entity.js';
import { Account } from './account.entity.js';

@Entity('journal_line')
@Index(['journalEntryId'])
@Index(['accountId'])
@Index(['costCenterId'])
export class JournalLine {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  journalEntryId: string;

  @Column({ type: 'uuid' })
  accountId: string;

  @Column({ type: 'decimal', precision: 18, scale: 2, default: 0 })
  debit: number;

  @Column({ type: 'decimal', precision: 18, scale: 2, default: 0 })
  credit: number;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'uuid', nullable: true })
  costCenterId: string;

  @Column({ type: 'uuid', nullable: true })
  taxId: string;

  @CreateDateColumn()
  createdAt: Date;

  // Relations
  @ManyToOne(() => JournalEntry, (entry) => entry.lines)
  @JoinColumn({ name: 'journalEntryId' })
  journalEntry: JournalEntry;

  @ManyToOne(() => Account, (account) => account.journalLines)
  @JoinColumn({ name: 'accountId' })
  account: Account;
}