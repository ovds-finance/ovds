import { Body, Controller, Headers, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { Throttle } from '../common/throttle.decorator';

import { InstallSetupDto } from './install.dto';
import { InstallService } from './install.service';

@ApiTags('install')
@Controller('install')
export class InstallController {
  constructor(private readonly installService: InstallService) {}

  // POST /install/setup — creates the first SUPERADMIN.
  // No JWT guard: pre-install there are no users. Access is gated by
  // INSTALL_SECRET (mandatory in production/staging); see InstallService.
  @Post('setup')
  @HttpCode(HttpStatus.CREATED)
  @Throttle(60000, 5)
  @ApiOperation({ summary: 'Create the first super admin (install-secret gated)' })
  async setup(
    @Body() dto: InstallSetupDto,
    @Headers('x-install-secret') providedSecret?: string,
  ) {
    const user = await this.installService.setup(dto, providedSecret);
    return { success: true, data: user };
  }
}
