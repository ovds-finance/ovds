import { Entity, PrimaryGeneratedColumn, Column, OneToMany, ManyToOne, JoinColumn, Index, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity('chart_of_accounts')
@Index(['companyId'])
@Index(['isActive'])
export class ChartOfAccounts {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 200 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ default: false })
  isActive: boolean;

  @Column({ default: false })
  isDefault: boolean;

  @Column({ type: 'uuid', nullable: true })
  companyId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Relations
  @OneToMany(() => ChartOfAccountsAccount, (account) => account.chartOfAccounts)
  accounts: ChartOfAccountsAccount[];
}

@Entity('chart_of_accounts_account')
@Index(['chartOfAccountsId', 'code'], { unique: true })
export class ChartOfAccountsAccount {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  chartOfAccountsId: string;

  // Relations
  @ManyToOne(() => ChartOfAccounts, (coa) => coa.accounts)
  @JoinColumn({ name: 'chartOfAccountsId' })
  chartOfAccounts: ChartOfAccounts;

  @Column({ length: 20 })
  code: string;

  @Column({ length: 200 })
  name: string;

  @Column({ length: 50 })
  type: string;

  @Column({ length: 50 })
  category: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'uuid', nullable: true })
  parentCode: string;

  @Column({ default: true })
  allowPosting: boolean;

  @CreateDateColumn()
  createdAt: Date;
}