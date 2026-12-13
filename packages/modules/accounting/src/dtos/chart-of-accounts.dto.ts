import { IsString, IsOptional, IsArray, ValidateNested, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ChartOfAccountsAccountDto {
  @ApiProperty({ example: '1000' })
  @IsString()
  code: string;

  @ApiProperty({ example: 'Cash and Cash Equivalents' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'ASSET' })
  @IsString()
  type: string;

  @ApiProperty({ example: 'CURRENT_ASSET' })
  @IsString()
  category: string;

  @ApiPropertyOptional({ example: 'Main operating cash account' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: '100' })
  @IsOptional()
  @IsUUID()
  parentCode?: string;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  allowPosting?: boolean;
}

export class ChartOfAccountsDto {
  @ApiProperty({ example: 'Standard Ethiopian Chart of Accounts' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'Default chart of accounts for Ethiopian companies' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'company-uuid-123' })
  @IsOptional()
  @IsUUID()
  companyId?: string;

  @ApiProperty({ type: [ChartOfAccountsAccountDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChartOfAccountsAccountDto)
  accounts: ChartOfAccountsAccountDto[];

  @ApiPropertyOptional({ example: true, default: false })
  @IsOptional()
  isDefault?: boolean;
}