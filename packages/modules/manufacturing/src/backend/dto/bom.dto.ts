import { IsString, IsNumber, IsOptional, IsUUID, IsBoolean, ValidateNested, IsArray } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BOMComponentDto {
  @ApiProperty()
  @IsUUID()
  itemId: string;

  @ApiProperty()
  @IsNumber()
  quantity: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  unitOfMeasure?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  scrapRatePct?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  standardCost?: number;
}

export class CreateBOMDto {
  @ApiProperty()
  @IsUUID()
  productId: string;

  @ApiProperty()
  @IsString()
  version: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BOMComponentDto)
  components: BOMComponentDto[];
}

export class ExplodeBOMDto {
  @ApiProperty()
  @IsNumber()
  quantity: number;
}

export class CompareBOMDto {
  @ApiProperty()
  @IsUUID()
  compareWithId: string;
}