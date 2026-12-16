import { IsString, IsNumber, IsOptional, IsUUID, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PostProductionRunDto {
  @ApiProperty()
  @IsString()
  postingDate: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}