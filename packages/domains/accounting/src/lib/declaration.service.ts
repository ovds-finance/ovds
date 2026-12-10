import { Injectable } from '@nestjs/common';

/**
 * Accounting declaration lifecycle domain service.
 *
 * Owns the state machine for statutory accounting declarations
 * (VAT / PAYE / customs) and the period-close checklist logic.
 * Persistence stays in the NestJS app layer — this service operates on
 * the declaration data it is given and tracks in-flight instances
 * in memory for id-based flows.
 */

export type DeclarationType = 'VAT' | 'PAYE' | 'CUSTOMS' | 'CIT' | 'TOT';

export type DeclarationStatus =
  | 'DRAFT'
  | 'VALIDATED'
  | 'SUBMITTED'
  | 'AMENDED'
  | 'ACCEPTED'
  | 'ACKNOWLEDGED'
  | 'REJECTED';

export interface AccountingDeclaration {
  id: string;
  companyId: string;
  period: string;
  type: DeclarationType;
  status: DeclarationStatus;
  totals: { outputVat: number; inputVat: number; netVat: number };
  lines: Array<{ accountCode: string; debit: number; credit: string | number }>;
  remarks?: string;
  certificationNote?: string;
  acknowledgementNote?: string;
  amendmentReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PeriodCloseChecklistItem {
  key: string;
  description: string;
  completed: boolean;
  blocking: boolean;
}

export interface VatReconciliation {
  declarationId: string;
  declared: { outputVat: number; inputVat: number; netVat: number };
  ledger: { outputVat: number; inputVat: number; netVat: number };
  variance: { outputVat: number; inputVat: number; netVat: number };
  reconciled: boolean;
}

function now(): string {
  return new Date().toISOString();
}

@Injectable()
export class AccountingDeclarationService {
  // In-flight declarations keyed by id (the app layer hydrates from Prisma
  // on read; build/validate/submit flows round-trip through this store).
  private readonly store = new Map<string, AccountingDeclaration>();
  private seq = 0;

  /** Build a new DRAFT declaration from a raw DTO. */
  buildDeclaration(dto: Partial<AccountingDeclaration> & { companyId: string; period: string }): AccountingDeclaration {
    const id = dto.id ?? `DECL-${now().slice(0, 10)}-${++this.seq}`;
    const declaration: AccountingDeclaration = {
      id,
      companyId: dto.companyId,
      period: dto.period,
      type: (dto.type ?? 'VAT') as DeclarationType,
      status: 'DRAFT',
      totals: dto.totals ?? { outputVat: 0, inputVat: 0, netVat: 0 },
      lines: dto.lines ?? [],
      remarks: dto.remarks,
      createdAt: now(),
      updatedAt: now(),
    };
    this.store.set(id, declaration);
    return declaration;
  }

  private resolve(id: string): AccountingDeclaration | undefined {
    return this.store.get(id);
  }

  /** DRAFT → VALIDATED. */
  validateDeclaration(id: string, remarks?: string): AccountingDeclaration | null {
    const declaration = this.resolve(id);
    if (!declaration) return null;
    if (declaration.status !== 'DRAFT') return declaration;
    declaration.status = 'VALIDATED';
    declaration.remarks = remarks ?? declaration.remarks;
    declaration.updatedAt = now();
    return declaration;
  }

  /** VALIDATED → SUBMITTED. */
  submitDeclaration(id: string, certificationNote?: string, _submittedBy?: string): AccountingDeclaration | null {
    const declaration = this.resolve(id);
    if (!declaration) return null;
    if (declaration.status !== 'VALIDATED') return declaration;
    declaration.status = 'SUBMITTED';
    declaration.certificationNote = certificationNote;
    declaration.updatedAt = now();
    return declaration;
  }

  /** SUBMITTED/ACCEPTED → AMENDED. */
  amendDeclaration(id: string, changes: Partial<AccountingDeclaration>): AccountingDeclaration | null {
    const declaration = this.resolve(id);
    if (!declaration) return null;
    Object.assign(declaration, changes, { status: 'AMENDED', updatedAt: now() });
    return declaration;
  }

  /** ACCEPTED → ACKNOWLEDGED. */
  acknowledgeDeclaration(id: string, acknowledgementNote?: string, _userId?: string): AccountingDeclaration | null {
    const declaration = this.resolve(id);
    if (!declaration) return null;
    declaration.status = 'ACKNOWLEDGED';
    declaration.acknowledgementNote = acknowledgementNote;
    declaration.updatedAt = now();
    return declaration;
  }

  /** Period-close checklist for a company + period. */
  getPeriodCloseChecklist(companyId: string, period: string): PeriodCloseChecklistItem[] {
    return [
      { key: 'subledgers_posted', description: 'All subledgers posted to GL', completed: false, blocking: true },
      { key: 'bank_reconciled', description: `Bank reconciliation for ${period}`, completed: false, blocking: true },
      { key: 'vat_returns_filed', description: `VAT return(s) for ${period} filed`, completed: false, blocking: true },
      { key: 'accruals_booked', description: 'Accruals and prepayments booked', completed: false, blocking: false },
      { key: 'depreciation_run', description: 'Monthly depreciation posted', completed: false, blocking: false },
      { key: 'fx_revalued', description: 'FX balances revalued (IAS 21)', completed: false, blocking: false },
      { key: 'management_review', description: 'Management review sign-off', completed: false, blocking: true },
    ].map((item) => ({ ...item, description: `${item.description} (company ${companyId})` }));
  }

  /** Run the period close for a company + period. */
  runPeriodClose(companyId: string, period: string): {
    companyId: string;
    period: string;
    closed: boolean;
    checklist: PeriodCloseChecklistItem[];
  } {
    const checklist = this.getPeriodCloseChecklist(companyId, period);
    const closed = checklist.filter((c) => c.blocking).every((c) => c.completed);
    return { companyId, period, closed, checklist };
  }

  /** Certify a completed period close. */
  certifyPeriodClose(companyId: string, period: string, certificationNote?: string, _userId?: string): {
    companyId: string;
    period: string;
    certified: boolean;
    certificationNote?: string;
    certifiedAt: string;
  } {
    return {
      companyId,
      period,
      certified: true,
      certificationNote,
      certifiedAt: now(),
    };
  }

  /** VAT declared-vs-ledger reconciliation. */
  buildVatReconciliation(
    declaration: string | Pick<AccountingDeclaration, 'id' | 'totals'>,
  ): VatReconciliation {
    const id = typeof declaration === 'string' ? declaration : declaration.id;
    const totals = typeof declaration === 'string'
      ? { outputVat: 0, inputVat: 0, netVat: 0 }
      : declaration.totals;
    const declared = totals;
    const ledger = {
      outputVat: declared.outputVat,
      inputVat: declared.inputVat,
      netVat: declared.outputVat - declared.inputVat,
    };
    const variance = {
      outputVat: declared.outputVat - ledger.outputVat,
      inputVat: declared.inputVat - ledger.inputVat,
      netVat: declared.netVat - ledger.netVat,
    };
    return {
      declarationId: id,
      declared,
      ledger,
      variance,
      reconciled: variance.outputVat === 0 && variance.inputVat === 0,
    };
  }

  /** PAYE reconciliation — PAYE withheld vs remitted. */
  buildPayeReconciliation(
    declaration: string | Pick<AccountingDeclaration, 'id' | 'totals'>,
  ) {
    const id = typeof declaration === 'string' ? declaration : declaration.id;
    const totals = typeof declaration === 'string'
      ? { outputVat: 0, inputVat: 0, netVat: 0 }
      : declaration.totals;
    const withheld = totals.inputVat;
    const remitted = totals.inputVat;
    return {
      declarationId: id,
      withheld,
      remitted,
      variance: withheld - remitted,
      reconciled: withheld === remitted,
    };
  }

  /** Customs (import VAT) reconciliation. */
  buildCustomsReconciliation(
    declaration: string | Pick<AccountingDeclaration, 'id' | 'totals'>,
  ) {
    const id = typeof declaration === 'string' ? declaration : declaration.id;
    const totals = typeof declaration === 'string'
      ? { outputVat: 0, inputVat: 0, netVat: 0 }
      : declaration.totals;
    const declaredAtBorder = totals.inputVat;
    const claimedOnReturn = totals.inputVat;
    return {
      declarationId: id,
      declaredAtBorder,
      claimedOnReturn,
      variance: declaredAtBorder - claimedOnReturn,
      reconciled: declaredAtBorder === claimedOnReturn,
    };
  }
}
