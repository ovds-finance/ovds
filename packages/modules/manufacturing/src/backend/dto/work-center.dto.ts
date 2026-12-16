import { IsString, IsNumber, IsOptional, IsUUID, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateWorkCenterDto {
  @ApiProperty()
  @IsString()
  code: string;

  @ApiProperty()
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty()
  @IsNumber()
  capacityPerHour: number;

  @ApiProperty()
  @IsString()
  capacityUnit: string; // HOURS, UNITS

  @ApiProperty()
  @IsNumber()
  overheadRatePerHour: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  efficiencyPct?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}