/**
 * Tax module DTOs — typed request bodies replacing all previous `body: any`
 * parameters. Enforces required fields and value ranges at the NestJS
 * validation-pipe layer (ZodValidationPipe).
 */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNumber,
  IsOptional,
  IsIn,
  IsDateString,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

// ─── WHT Certificate ──────────────────────────────────────────────────────────
// Field names match TaxService.createWhtCertificate() signature:
//   { vendorId, whtType, amount, period }

export class CreateWhtCertificateDto {
  @ApiProperty({ description: 'Vendor ID from the Vendor master', maxLength: 36 })
  @IsString() @MaxLength(36)
  vendorId: string;

  @ApiProperty({ description: 'WHT type: GOODS | SERVICES | IMPORT | DIVIDEND | INTEREST | ROYALTY | GOVERNMENT' })
  @IsIn(['GOODS', 'SERVICES', 'IMPORT', 'DIVIDEND', 'INTEREST', 'ROYALTY', 'GOVERNMENT'])
  whtType: string;

  @ApiProperty({ description: 'Gross payment amount as string (ETB, e.g. "5000.00")' })
  @IsString()
  amount: string;

  @ApiProperty({ description: 'Tax period in YYYY-MM format', maxLength: 7 })
  @IsString() @MaxLength(7)
  period: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @MaxLength(500)
  notes?: string;
}

// ─── TOT Filing ───────────────────────────────────────────────────────────────
// Field names match TaxService.createTotFiling() signature:
//   { period, goodsAmount, servicesAmount }

export class CreateTotFilingDto {
  @ApiProperty({ description: 'Filing period in YYYY-MM format', maxLength: 7 })
  @IsString() @MaxLength(7)
  period: string;

  @ApiProperty({ description: 'Total taxable goods sales as string (ETB, e.g. "50000.00")' })
  @IsString()
  goodsAmount: string;

  @ApiProperty({ description: 'Total taxable services revenue as string (ETB, e.g. "20000.00")' })
  @IsString()
  servicesAmount: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @MaxLength(500)
  notes?: string;
}

// ─── Tax Filing (generic — VAT / BIT) ─────────────────────────────────────────
// NOTE: packages/shared/dto/src/ovds/tax.dto.ts contains a richer
// CreateTaxFilingDto used by the full filing form. The two diverged when
// EIMS-specific fields were added to the shared version. This backend class
// is intentionally minimal — only the fields needed by POST /tax/filings.
// If the endpoint is extended, consider importing from @ovds/dto instead.

export class CreateTaxFilingDto {
  @ApiProperty({ description: 'Filing type: VAT | BIT | TOT | WHT' })
  @IsIn(['VAT', 'BIT', 'TOT', 'WHT'])
  type: string;

  @ApiProperty({ description: 'Filing period in YYYY-MM or YYYY format', maxLength: 7 })
  @IsString() @MaxLength(7)
  period: string;

  @ApiProperty({ description: 'Total tax amount (ETB)' })
  @IsNumber() @Min(0)
  totalAmount: number;

  @ApiPropertyOptional({ description: 'Filing status: DRAFT | SUBMITTED | ACCEPTED | REJECTED' })
  @IsOptional() @IsIn(['DRAFT', 'SUBMITTED', 'ACCEPTED', 'REJECTED'])
  status?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @MaxLength(100)
  referenceNumber?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @MaxLength(1000)
  notes?: string;
}

// ─── Schedule C — Business Income Tax Declaration ───────────────────────────────

export class CreateScheduleCDeclarationDto {
  @ApiProperty({ description: 'Fiscal year (e.g., 2025)' })
  @IsNumber() @Min(2000) @Max(2100)
  year: number;

  @ApiProperty({ description: 'Sector: GENERAL_COMMERCIAL | BANK | INSURANCE' })
  @IsIn(['GENERAL_COMMERCIAL', 'BANK', 'INSURANCE'])
  sector: string;

  @ApiProperty({ description: 'Form type: SECTOR_BASED | CONSOLIDATED' })
  @IsIn(['SECTOR_BASED', 'CONSOLIDATED'])
  formType: string;

  @ApiProperty({ description: 'Taxpayer information (Section 1)' })
  taxpayerInfo: {
    taxpayerName: string;
    region: string;
    zone: string;
    woreda: string;
    kebele: string;
    houseNumber: string;
    tin: string;
    taxAccountNumber: string;
    taxCenter: string;
    telephone: string;
    email: string;
    fax: string;
    year: string;
    documentNumber?: string;
    pageOf?: string;
  };

  @ApiProperty({ description: 'Line items (Section 2) - masterLine keyed values' })
  lines: Record<string, {
    masterLine: number;
    valueCents: number;
    formLine: number;
    description: string;
    computed: boolean;
    sector: string;
  }>;

  @ApiPropertyOptional({ description: 'Status: DRAFT | FILED | PAID | EXEMPT', default: 'DRAFT' })
  @IsOptional() @IsIn(['DRAFT', 'FILED', 'PAID', 'EXEMPT'])
  status?: string;
}

export class SubmitScheduleCDeclarationDto {
  @ApiProperty({ description: 'Declaration ID' })
  @IsString()
  id: string;
}

// ─── Penalty Calculation ──────────────────────────────────────────────────────

export class CalculatePenaltyDto {
  @ApiProperty({ description: 'Original tax amount due (ETB)' })
  @IsNumber() @Min(0)
  amount: number;

  @ApiProperty({ description: 'Number of days past the filing due date' })
  @IsNumber() @Min(0)
  daysLate: number;

  @ApiPropertyOptional({
    description: 'Monthly penalty rate as a percentage (default 1.5% per month per Proc. 1395/2025)',
    default: 1.5,
  })
  @IsOptional() @IsNumber() @Min(0) @Max(100)
  rate?: number;

  @ApiPropertyOptional({ description: 'Filing type context for display', maxLength: 10 })
  @IsOptional() @IsString() @MaxLength(10)
  type?: string;

  @ApiPropertyOptional({ description: 'Period context for display', maxLength: 7 })
  @IsOptional() @IsString() @MaxLength(7)
  period?: string;
}

// ─── Enhanced Penalty Calculation (using tax-calculator engine) ────────────────

/**
 * Tax types accepted by the tax-calculator engine. Declared once so the
 * validation decorator and the field type cannot drift apart, and so the
 * service signatures in `tax.service.ts` receive a value TypeScript accepts
 * rather than a bare `string`.
 */
export const CALCULABLE_TAX_TYPES = ['VAT', 'TOT', 'WHT', 'BIT'] as const;

export type CalculableTaxType = (typeof CALCULABLE_TAX_TYPES)[number];

export class CalculateTaxPenaltiesDto {
  @ApiProperty({ description: 'Tax type: VAT | TOT | WHT | BIT', enum: CALCULABLE_TAX_TYPES })
  @IsIn(CALCULABLE_TAX_TYPES)
  taxType: CalculableTaxType;

  @ApiProperty({ description: 'Tax amount due (ETB)' })
  @IsString()
  taxDue: string;

  @ApiProperty({ description: 'Days past due date' })
  @IsNumber() @Min(0)
  daysLate: number;

  @ApiPropertyOptional({ description: 'Under-declared amount (ETB)' })
  @IsOptional() @IsString()
  underDeclaredAmount?: string;

  @ApiPropertyOptional({ description: 'Whether this is a false/fraudulent return' })
  @IsOptional() @IsNumber()
  isFalseReturn?: number; // 0 or 1
}

// ─── Interest Calculation ──────────────────────────────────────────────────────

export class CalculateTaxInterestDto {
  @ApiProperty({ description: 'Tax type identifier' })
  @IsString()
  taxType: string;

  @ApiProperty({ description: 'Principal tax amount (ETB)' })
  @IsString()
  principal: string;

  @ApiProperty({ description: 'Due date in ISO format' })
  @IsDateString()
  dueDate: string;

  @ApiPropertyOptional({ description: 'Payment date (defaults to now)' })
  @IsOptional() @IsDateString()
  paidDate?: string;

  @ApiPropertyOptional({ description: 'Use compound monthly interest' })
  @IsOptional() @IsNumber()
  compoundMonthly?: number; // 0 or 1
}

// ─── Total Liability Calculation ──────────────────────────────────────────────

export class CalculateTotalLiabilityDto {
  @ApiProperty({ description: 'Tax type: VAT | TOT | WHT | BIT', enum: CALCULABLE_TAX_TYPES })
  @IsIn(CALCULABLE_TAX_TYPES)
  taxType: CalculableTaxType;

  @ApiProperty({ description: 'Tax amount due (ETB)' })
  @IsString()
  taxDue: string;

  @ApiProperty({ description: 'Due date in ISO format' })
  @IsDateString()
  dueDate: string;

  @ApiPropertyOptional({ description: 'Under-declared amount (ETB)' })
  @IsOptional() @IsString()
  underDeclaredAmount?: string;

  @ApiPropertyOptional({ description: 'Whether this is a false/fraudulent return' })
  @IsOptional() @IsNumber()
  isFalseReturn?: number;

  @ApiPropertyOptional({ description: 'Payment date (defaults to now)' })
  @IsOptional() @IsDateString()
  paidDate?: string;
}
