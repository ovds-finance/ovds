import { IsString, IsOptional, IsEnum, IsArray, ValidateNested, IsUUID, IsDate, Min, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { JournalEntryStatus } from '../enums.js';

export class JournalLineDto {
  @ApiProperty({ example: 'acc-uuid-123' })
  @IsUUID()
  accountId: string;

  @ApiProperty({ example: 1000.00 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  debit: number;

  @ApiProperty({ example: 0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  credit: number;

  @ApiPropertyOptional({ example: 'Payment received from customer' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'cost-center-uuid' })
  @IsOptional()
  @IsUUID()
  costCenterId?: string;

  @ApiPropertyOptional({ example: 'tax-uuid' })
  @IsOptional()
  @IsUUID()
  taxId?: string;
}

export class CreateJournalEntryDto {
  @ApiProperty({ example: '2024-01-15' })
  @Type(() => Date)
  @IsDate()
  date: Date;

  @ApiProperty({ example: 'SALES-2024-001' })
  @IsString()
  reference: string;

  @ApiProperty({ example: 'Sales invoice payment received' })
  @IsString()
  description: string;

  @ApiPropertyOptional({ enum: JournalEntryStatus, default: JournalEntryStatus.DRAFT })
  @IsOptional()
  @IsEnum(JournalEntryStatus)
  status?: JournalEntryStatus;

  @ApiPropertyOptional({ example: 'period-uuid' })
  @IsOptional()
  @IsUUID()
  periodId?: string;

  @ApiProperty({ type: [JournalLineDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => JournalLineDto)
  lines: JournalLineDto[];

  @ApiPropertyOptional({ example: 'invoice-uuid-123' })
  @IsOptional()
  @IsUUID()
  sourceDocumentId?: string;

  @ApiPropertyOptional({ example: 'INVOICE' })
  @IsOptional()
  @IsString()
  sourceDocumentType?: string;
}