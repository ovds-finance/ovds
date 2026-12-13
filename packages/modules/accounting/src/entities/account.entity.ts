import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, Index, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { AccountType, AccountCategory } from '../enums.js';
import { JournalLine } from './journal-line.entity.js';
import { LedgerEntry } from './ledger-entry.entity.js';

@Entity('account')
@Index(['code', 'companyId'], { unique: true })
@Index(['companyId'])
@Index(['tenantId'])
@Index(['parentId'])
export class Account {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 20 })
  code: string;

  @Column({ length: 200 })
  name: string;

  @Column({ type: 'enum', enum: AccountType })
  type: AccountType;

  @Column({ type: 'enum', enum: AccountCategory })
  category: AccountCategory;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ default: true })
  isActive: boolean;

  @Column({ default: true })
  isLeaf: boolean;

  @Column({ default: true })
  allowPosting: boolean;

  @Column({ type: 'uuid', nullable: true })
  parentId: string;

  @Column({ type: 'uuid', nullable: true })
  companyId: string;

  @Column({ type: 'uuid', nullable: true })
  tenantId: string;

  @Column({ length: 3, default: 'ETB' })
  currency: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Relations
  @ManyToOne(() => Account, (account) => account.subAccounts)
  @JoinColumn({ name: 'parentId' })
  parent: Account;

  @OneToMany(() => Account, (account) => account.parent)
  subAccounts: Account[];

  @OneToMany(() => JournalLine, (line) => line.account)
  journalLines: JournalLine[];

  @OneToMany(() => LedgerEntry, (entry) => entry.account)
  ledgerEntries: LedgerEntry[];
}