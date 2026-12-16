import { IsString, IsNumber, IsOptional, IsUUID, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateReceiptDto {
  @ApiProperty()
  @IsUUID()
  fundId: string;

  @ApiProperty()
  @IsString()
  source: string; // TAX, GRANT, LOAN, OTHER

  @ApiProperty()
  @IsString()
  payerName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  payerTin?: string;

  @ApiProperty()
  @IsNumber()
  amount: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reference?: string;
}