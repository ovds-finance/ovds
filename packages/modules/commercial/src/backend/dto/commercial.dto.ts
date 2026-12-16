import { IsString, IsNumber, IsOptional, IsUUID, IsEnum, ValidateNested, IsArray, IsDate } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePriceListDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsString()
  code: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDate()
  effectiveFrom?: Date;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDate()
  effectiveTo?: Date;

  @ApiProperty()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PriceListLineDto)
  lines: PriceListLineDto[];
}

export class PriceListLineDto {
  @ApiProperty()
  @IsUUID()
  itemId: string;

  @ApiProperty()
  @IsNumber()
  price: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  minQuantity?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  discountPct?: number;
}

export class CreatePosTerminalDto {
  @ApiProperty()
  @IsString()
  terminalCode: string;

  @ApiProperty()
  @IsString()
  location: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  assignedCashierId?: string;
}

export class OpenPosShiftDto {
  @ApiProperty()
  @IsUUID()
  terminalId: string;

  @ApiProperty()
  @IsUUID()
  cashierId: string;

  @ApiProperty()
  @IsNumber()
  openingFloat: number;
}

export class ClosePosShiftDto {
  @ApiProperty()
  @IsNumber()
  closingFloat: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  actualCashCount?: number;
}

export class CreateCommercialInvoiceDto {
  @ApiProperty()
  @IsUUID()
  customerId: string;

  @ApiProperty()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CommercialInvoiceLineDto)
  lines: CommercialInvoiceLineDto[];
}

export class CommercialInvoiceLineDto {
  @ApiProperty()
  @IsUUID()
  itemId: string;

  @ApiProperty()
  @IsNumber()
  quantity: number;

  @ApiProperty()
  @IsNumber()
  unitPrice: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  discountPct?: number;
}

export class CreateConsignmentDto {
  @ApiProperty()
  @IsUUID()
  consignorId: string;

  @ApiProperty()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ConsignmentLineDto)
  lines: ConsignmentLineDto[];
}

export class ConsignmentLineDto {
  @ApiProperty()
  @IsUUID()
  itemId: string;

  @ApiProperty()
  @IsNumber()
  quantity: number;

  @ApiProperty()
  @IsNumber()
  unitCost: number;
}

export class CreatePromotionDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsString()
  code: string;

  @ApiProperty()
  @IsDate()
  startDate: Date;

  @ApiProperty()
  @IsDate()
  endDate: Date;

  @ApiProperty()
  @IsEnum(['PERCENTAGE', 'FIXED_AMOUNT', 'BUY_X_GET_Y'])
  type: string;

  @ApiProperty()
  @IsNumber()
  value: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsUUID(4, { each: true })
  applicableItemIds?: string[];
}