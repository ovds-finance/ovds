import { IsString, IsOptional, IsUUID, IsEnum, IsNumber, IsDate, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateDonorDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  tin?: string;

  @ApiProperty()
  @IsEnum(['INDIVIDUAL', 'CORPORATE', 'FOUNDATION', 'GOVERNMENT', 'MULTILATERAL'])
  type: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  contactPerson?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;
}

export class CreateGrantAgreementDto {
  @ApiProperty()
  @IsUUID()
  donorId: string;

  @ApiProperty()
  @IsString()
  agreementNo: string;

  @ApiProperty()
  @IsString()
  title: string;

  @ApiProperty()
  @IsNumber()
  totalAmount: number;

  @ApiProperty()
  @IsString()
  currency: string;

  @ApiProperty()
  @IsDate()
  startDate: Date;

  @ApiProperty()
  @IsDate()
  endDate: Date;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}

export class CreateGrantBudgetDto {
  @ApiProperty()
  @IsUUID()
  grantAgreementId: string;

  @ApiProperty()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GrantBudgetLineDto)
  lines: GrantBudgetLineDto[];
}

export class GrantBudgetLineDto {
  @ApiProperty()
  @IsString()
  budgetCategory: string;

  @ApiProperty()
  @IsString()
  accountCode: string;

  @ApiProperty()
  @IsNumber()
  budgetedAmount: number;
}

export class CreateDisbursementDto {
  @ApiProperty()
  @IsUUID()
  grantAgreementId: string;

  @ApiProperty()
  @IsNumber()
  amount: number;

  @ApiProperty()
  @IsString()
  disbursementDate: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reference?: string;
}

export class CreateCostAllocationDto {
  @ApiProperty()
  @IsUUID()
  grantAgreementId: string;

  @ApiProperty()
  @IsString()
  programCode: string;

  @ApiProperty()
  @IsNumber()
  amount: number;

  @ApiProperty()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CostAllocationLineDto)
  lines: CostAllocationLineDto[];
}

export class CostAllocationLineDto {
  @ApiProperty()
  @IsString()
  expenseCategory: string; // PROGRAM, MGMT_GENERAL, FUNDRAISING

  @ApiProperty()
  @IsString()
  accountCode: string;

  @ApiProperty()
  @IsNumber()
  amount: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}