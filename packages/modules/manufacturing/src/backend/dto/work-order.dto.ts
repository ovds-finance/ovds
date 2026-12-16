import { IsString, IsNumber, IsOptional, IsUUID, IsEnum, IsBoolean, ValidateNested, IsArray } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateWorkOrderDto {
  @ApiProperty()
  @IsUUID()
  bomId: string;

  @ApiProperty()
  @IsUUID()
  workCenterId: string;

  @ApiProperty()
  @IsNumber()
  plannedQuantity: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reference?: string;
}

export class StartWorkOrderDto {
  @ApiProperty()
  @IsString()
  startedBy: string;
}

export class IssueMaterialsDto {
  @ApiProperty()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => IssueMaterialLineDto)
  lines: IssueMaterialLineDto[];
}

export class IssueMaterialLineDto {
  @ApiProperty()
  @IsUUID()
  itemId: string;

  @ApiProperty()
  @IsNumber()
  quantity: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  actualCost?: number;
}

export class RecordLaborDto {
  @ApiProperty()
  @IsString()
  employeeId: string;

  @ApiProperty()
  @IsNumber()
  hours: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  actualRate?: number;
}

export class CompleteWorkOrderDto {
  @ApiProperty()
  @IsNumber()
  completedQuantity: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  autoVariance?: boolean;
}