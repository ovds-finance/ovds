import { IsString, IsNumber, IsOptional, IsUUID, IsEnum, IsDate } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateVoucherDto {
  @ApiProperty()
  @IsUUID()
  budgetVoteId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  encumbranceId?: string;

  @ApiProperty()
  @IsString()
  payeeName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  payeeTin?: string;

  @ApiProperty()
  @IsNumber()
  grossAmount: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  whtAmount?: number;

  @ApiProperty()
  @IsNumber()
  netPayable: number;
}

export class ApproveVoucherDto {
  @ApiProperty()
  @IsString()
  approvedBy: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class PayVoucherDto {
  @ApiProperty()
  @IsString()
  paidBy: string;

  @ApiProperty()
  @IsString()
  paymentRef: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDate()
  paidAt?: Date;
}