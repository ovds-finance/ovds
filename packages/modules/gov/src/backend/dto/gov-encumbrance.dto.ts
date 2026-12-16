import { IsString, IsNumber, IsOptional, IsUUID, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateEncumbranceDto {
  @ApiProperty()
  @IsUUID()
  budgetVoteId: string;

  @ApiProperty()
  @IsString()
  poOrContractRef: string;

  @ApiProperty()
  @IsUUID()
  vendorId: string;

  @ApiProperty()
  @IsNumber()
  encumberedAmount: number;
}

export class ReleaseEncumbranceDto {
  @ApiProperty()
  @IsNumber()
  liquidatedAmount: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  voucherId?: string;
}