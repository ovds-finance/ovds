export class AccountingDeclarationLineDto {
  statementType!: string;
  lineNumber!: number;
  accountCode?: string;
  accountName!: string;
  accountType?: string;
  debitAmount?: number;
  creditAmount?: number;
  balance?: number;
  note?: string;
  isAdjusted?: boolean;
  adjustmentReason?: string;
}

export class CreateAccountingDeclarationDto {
  period!: string;
  type!: string;
  companyId?: string;
  trialBalanceLines!: AccountingDeclarationLineDto[];
  balanceSheetLines!: AccountingDeclarationLineDto[];
  profitLossLines!: AccountingDeclarationLineDto[];
  cashFlowLines?: AccountingDeclarationLineDto[];
  notes?: string;
}

export class ValidateAccountingDeclarationDto {
  id!: string;
  remarks?: string;
}

export class SubmitAccountingDeclarationDto {
  id!: string;
  certificationNote?: string;
}

export class AmendAccountingDeclarationDto {
  id!: string;
  amendmentReason!: string;
  updatedLines!: AccountingDeclarationLineDto[];
}

export class AcknowledgeAccountingDeclarationDto {
  id!: string;
  acknowledgementNote?: string;
}

export class PeriodCloseQueryDto {
  companyId!: string;
  period!: string;
}

export class RunPeriodCloseDto {
  companyId!: string;
  period!: string;
}

export class CertifyPeriodCloseDto {
  companyId!: string;
  period!: string;
  certificationNote?: string;
}
