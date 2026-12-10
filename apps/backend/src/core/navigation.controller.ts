import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader } from '@nestjs/swagger';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

import { DynamicNavigationService, DynamicNavigationConfig } from './dynamic-navigation.service';
import { SectorConfigurationService, SectorTemplateWithModules } from './sector-configuration.service';

@ApiTags('navigation')
@ApiHeader({ name: 'x-company-id', required: false })
@Controller('navigation')
@UseGuards(JwtAuthGuard, RolesGuard)
export class NavigationController {
  constructor(
    private readonly navigationService: DynamicNavigationService,
    private readonly sectorConfig: SectorConfigurationService,
  ) {}

  @Get()
  @Roles('ADMIN', 'EMPLOYEE', 'ACCOUNTANT', 'MANAGER')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get dynamic navigation for current company' })
  async getNavigation(@Request() req: any): Promise<{ success: boolean; data: DynamicNavigationConfig }> {
    const companyId = req.user?.companyId;
    if (!companyId) {
      return { success: false, data: { sections: [], quickActions: [], userMenu: [] } };
    }

    const navigation = await this.navigationService.getNavigationForCompany(companyId);
    return { success: true, data: navigation };
  }

  @Get('sector/:sectorKey')
  @Roles('ADMIN', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get navigation preview for a sector template' })
  async getSectorNavigation(
    @Param('sectorKey') sectorKey: string,
  ): Promise<{ success: boolean; data: DynamicNavigationConfig }> {
    const navigation = await this.navigationService.getNavigationForSector(sectorKey);
    return { success: true, data: navigation };
  }

  @Get('modules')
  @Roles('ADMIN', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get all available modules for navigation' })
  async getAvailableModules(): Promise<{ success: boolean; data: string[] }> {
    const modules = this.navigationService.getAvailableModules();
    return { success: true, data: modules };
  }

  @Get('module/:moduleKey')
  @Roles('ADMIN', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get navigation items for a specific module' })
  async getModuleNavigation(
    @Param('moduleKey') moduleKey: string,
  ): Promise<{ success: boolean; data: any[] }> {
    const items = this.navigationService.getModuleNavigation(moduleKey);
    return { success: true, data: items };
  }
}

@ApiTags('sectors')
@ApiHeader({ name: 'x-company-id', required: false })
@Controller('sectors')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SectorController {
  constructor(private readonly sectorConfig: SectorConfigurationService) {}

  @Get()
  @Roles('ADMIN', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get all active sector templates for registration' })
  async getSectorTemplates(): Promise<{ success: boolean; data: SectorTemplateWithModules[] }> {
    const templates = await this.sectorConfig.getActiveSectorTemplates();
    return { success: true, data: templates };
  }

  @Get(':key')
  @Roles('ADMIN', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a specific sector template by key' })
  async getSectorTemplate(
    @Param('key') key: string,
  ): Promise<{ success: boolean; data: SectorTemplateWithModules | null }> {
    const template = await this.sectorConfig.getSectorTemplateByKey(key);
    return { success: true, data: template };
  }

  @Get('company/current')
  @Roles('ADMIN', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get the applied sector template for current company' })
  async getCompanySectorTemplate(@Request() req: any): Promise<{ success: boolean; data: SectorTemplateWithModules | null }> {
    const companyId = req.user?.companyId;
    if (!companyId) {
      return { success: true, data: null };
    }

    const template = await this.sectorConfig.getCompanySectorTemplate(companyId);
    return { success: true, data: template };
  }

  @Post('apply')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Apply a sector template to current company' })
  async applySectorTemplate(
    @Request() req: any,
    @Body() body: { sectorTemplateKey: string },
  ): Promise<{ success: boolean; message: string }> {
    const companyId = req.user?.companyId;
    const userId = req.user?.userId;

    if (!companyId || !userId) {
      return { success: false, message: 'Invalid request context' };
    }

    await this.sectorConfig.applySectorTemplate({
      companyId,
      sectorTemplateKey: body.sectorTemplateKey,
      activatedBy: userId,
    });

    return { success: true, message: 'Sector template applied successfully' };
  }

  @Post('change')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change sector template for current company' })
  async changeSectorTemplate(
    @Request() req: any,
    @Body() body: { newSectorTemplateKey: string },
  ): Promise<{ success: boolean; message: string }> {
    const companyId = req.user?.companyId;
    const userId = req.user?.userId;

    if (!companyId || !userId) {
      return { success: false, message: 'Invalid request context' };
    }

    await this.sectorConfig.changeSectorTemplate(companyId, body.newSectorTemplateKey, userId);

    return { success: true, message: 'Sector template changed successfully' };
  }
}