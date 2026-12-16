import { IsString, IsNumber, IsOptional, IsEnum, IsDate, ValidateNested, IsArray, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateBudgetLineDto {
  @ApiProperty()
  @IsString()
  programCode: string;

  @ApiProperty()
  @IsString()
  subProgramCode: string;

  @ApiProperty()
  @IsString()
  activityCode: string;

  @ApiProperty()
  @IsString()
  accountCode: string;

  @ApiProperty()
  @IsNumber()
  approvedAmount: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  revisedAmount?: number;
}

export class CreateBudgetDto {
  @ApiProperty()
  @IsUUID()
  fundId: string;

  @ApiProperty()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateBudgetLineDto)
  lines: CreateBudgetLineDto[];

  @ApiProperty()
  @IsNumber()
  fiscalYear: number;
}

export class UpdateBudgetDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  revisedAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  targetBudgetVoteId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  transferAmount?: number;
}

export class BudgetAvailabilityDto {
  @ApiProperty()
  @IsString()
  budgetVoteId: string;

  @ApiProperty()
  @IsNumber()
  requestedAmount: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  encumbranceId?: string;
}