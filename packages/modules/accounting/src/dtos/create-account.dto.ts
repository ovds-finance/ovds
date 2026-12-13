import { IsString, IsOptional, IsEnum, IsBoolean, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { AccountType, AccountCategory } from '../enums.js';

export class CreateAccountDto {
  @ApiProperty({ example: '1000' })
  @IsString()
  code: string;

  @ApiProperty({ example: 'Cash and Cash Equivalents' })
  @IsString()
  name: string;

  @ApiProperty({ enum: AccountType, example: AccountType.ASSET })
  @IsEnum(AccountType)
  type: AccountType;

  @ApiProperty({ enum: AccountCategory, example: AccountCategory.CURRENT_ASSET })
  @IsEnum(AccountCategory)
  category: AccountCategory;

  @ApiPropertyOptional({ example: 'Main operating cash account' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: '100' })
  @IsOptional()
  @IsString()
  @IsUUID()
  parentId?: string;

  @ApiPropertyOptional({ example: 'ETB', default: 'ETB' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  allowPosting?: boolean;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateAccountDto extends PartialType(CreateAccountDto) {}