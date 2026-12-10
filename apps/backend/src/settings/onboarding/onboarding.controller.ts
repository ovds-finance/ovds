/**
 * OnboardingController — real Prisma-backed onboarding flow management.
 * Queries the OnboardingResponse model.
 */
import {
  Controller, Get, Post, Body, Patch, Param,
  Headers, Request, Query, UseGuards, HttpCode, HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader } from '@nestjs/swagger';

import { SectorConfigurationService } from '../../core/sector-configuration.service';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { PrismaService } from '../../common/prisma.service';

@ApiTags('onboarding')
@ApiHeader({ name: 'x-company-id', required: false })
@Controller('onboarding')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OnboardingController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sectorConfig: SectorConfigurationService,
  ) {}

  @Get()
  @Roles('ADMIN', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get onboarding status for the current user' })
  async getOnboarding(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
  ) {
    const userId = req?.user?.userId;
    const record = userId
      ? await this.prisma.onboardingResponse.findFirst({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        }).catch(() => null)
      : null;

    const step = (record as any)?.step ?? 'WELCOME';
    const completed = (record as any)?.completedAt != null;
    return {
      success: true,
      data: {
        completed,
        step,
        record: record ?? null,
      },
    };
  }

  @Get('sectors')
  @Roles('ADMIN', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get available sector templates for registration' })
  async getSectorTemplates() {
    const templates = await this.sectorConfig.getActiveSectorTemplates();
    return { success: true, data: templates };
  }

  @Get('sectors/:key/navigation')
  @Roles('ADMIN', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get navigation preview for a sector template' })
  async getSectorNavigation(@Param('key') key: string) {
    const template = await this.sectorConfig.getSectorTemplateByKey(key);
    if (!template) {
      throw new NotFoundException(`Sector template "${key}" not found`);
    }
    return { success: true, data: template };
  }

  @Post('select-sector')
  @Roles('ADMIN', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Select sector during onboarding and apply template' })
  async selectSector(
    @Request() req: any,
    @Body() body: { sectorTemplateKey: string; companyId?: string },
  ) {
    const userId = req?.user?.userId;
    const companyId = body.companyId ?? req?.user?.companyId;

    if (!userId || !companyId) {
      throw new NotFoundException('User or company not found');
    }

    await this.sectorConfig.applySectorTemplate({
      companyId,
      sectorTemplateKey: body.sectorTemplateKey,
      activatedBy: userId,
    });

    // Update onboarding response with sector selection
    await this.prisma.onboardingResponse.create({
      data: {
        userId,
        step: 'SECTOR_SELECTED',
        status: 'COMPLETED',
        submittedBy: userId,
        data: JSON.stringify({ sectorTemplateKey: body.sectorTemplateKey }),
      } as any,
    });

    return { success: true, message: 'Sector template applied successfully' };
  }

  @Get('list')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List all onboarding responses (admin)' })
  async listOnboardings(
    @Query('status') status?: string,
    @Query('assignedTo') assignedTo?: string,
  ) {
    const where: any = {};
    if (status)     where.status     = status;
    if (assignedTo) where.assignedTo = assignedTo;
    const data = await this.prisma.onboardingResponse.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return { success: true, data };
  }

  @Post()
  @Roles('ADMIN', 'EMPLOYEE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Submit or update onboarding response' })
  async submitOnboarding(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Body() body: Record<string, unknown>,
  ) {
    const userId = (body.userId as string | undefined) ?? req?.user?.userId;
    const step   = (body.step   as string | undefined) ?? 'WELCOME';

    const data = await this.prisma.onboardingResponse.create({
      data: {
        ...body,
        userId,
        step,
        status:      (body.status as string | undefined) ?? 'PENDING',
        submittedBy: (body.submittedBy as string | undefined) ?? userId ?? null,
        data:        body.data ? (typeof body.data === 'string' ? body.data : JSON.stringify(body.data)) : '{}',
      } as any,
    });
    return { success: true, data };
  }

  @Patch(':id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update an onboarding response (admin use)' })
  async updateOnboarding(
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    const existing = await this.prisma.onboardingResponse.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Onboarding record ${id} not found`);
    const updateData: any = { ...body };
    if (body.status === 'COMPLETED' && !(existing as any).completedAt) {
      updateData.completedAt = new Date();
    }
    const data = await this.prisma.onboardingResponse.update({ where: { id }, data: updateData });
    return { success: true, data };
  }
}
