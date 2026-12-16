import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class InstallSetupDto {
  @ApiProperty({ description: 'Super admin username (login identifier)', example: 'superadmin@ovds.com' })
  @IsString()
  @MinLength(3)
  username: string;

  @ApiProperty({ description: 'Super admin password', minLength: 8 })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiPropertyOptional({ description: 'Optional primary company for the super admin user' })
  @IsOptional()
  @IsString()
  companyId?: string;
}
