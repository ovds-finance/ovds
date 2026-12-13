import { Entity, PrimaryGeneratedColumn, Column, OneToMany, Index, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { JournalEntry } from './journal-entry.entity.js';

@Entity('fiscal_period')
@Index(['companyId'])
@Index(['startDate', 'endDate'])
@Index(['isLocked'])
@Index(['isClosed'])
export class FiscalPeriod {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 50 })
  name: string;

  @Column({ type: 'date' })
  startDate: Date;

  @Column({ type: 'date' })
  endDate: Date;

  @Column({ default: false })
  isLocked: boolean;

  @Column({ default: false })
  isClosed: boolean;

  @Column({ type: 'uuid', nullable: true })
  companyId: string;

  @Column({ type: 'uuid', nullable: true })
  closedById: string | null;

  @Column({ type: 'timestamp', nullable: true })
  closedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Relations
  @OneToMany(() => JournalEntry, (entry) => entry.period)
  journalEntries: JournalEntry[];
}