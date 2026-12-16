import { IsString, IsNumber, IsOptional, IsUUID, IsEnum, ValidateNested, IsArray, IsDate } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateConstructionContractDto {
  @ApiProperty()
  @IsString()
  contractNo: string;

  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsUUID()
  customerId: string;

  @ApiProperty()
  @IsNumber()
  contractValue: number;

  @ApiProperty()
  @IsDate()
  startDate: Date;

  @ApiProperty()
  @IsDate()
  endDate: Date;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  retentionPct?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}

export class CreateBoqDto {
  @ApiProperty()
  @IsUUID()
  contractId: string;

  @ApiProperty()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BoqLineDto)
  lines: BoqLineDto[];
}

export class BoqLineDto {
  @ApiProperty()
  @IsString()
  itemCode: string;

  @ApiProperty()
  @IsString()
  description: string;

  @ApiProperty()
  @IsString()
  unit: string;

  @ApiProperty()
  @IsNumber()
  quantity: number;

  @ApiProperty()
  @IsNumber()
  unitRate: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  parentItemCode?: string;
}

export class CreateSubcontractDto {
  @ApiProperty()
  @IsUUID()
  contractId: string;

  @ApiProperty()
  @IsString()
  subcontractNo: string;

  @ApiProperty()
  @IsUUID()
  subcontractorId: string;

  @ApiProperty()
  @IsNumber()
  contractValue: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  retentionPct?: number;
}

export class CreateSiteTimesheetDto {
  @ApiProperty()
  @IsUUID()
  contractId: string;

  @ApiProperty()
  @IsDate()
  date: Date;

  @ApiProperty()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TimesheetLineDto)
  lines: TimesheetLineDto[];
}

export class TimesheetLineDto {
  @ApiProperty()
  @IsString()
  activityCode: string;

  @ApiProperty()
  @IsNumber()
  hours: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  equipmentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  fuelConsumed?: number;
}

export class ProgressBillingDto {
  @ApiProperty()
  @IsNumber()
  amount: number;

  @ApiProperty()
  @IsDate()
  billingDate: Date;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  retentionPct?: number;
}