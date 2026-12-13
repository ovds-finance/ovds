import {
  Controller, Get, Post, Delete,
  Body, Param, Query, Patch,
  UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { THROTTLE_TTL_MS } from '@ovds/shared';
import type {
  AabeClassificationInput,
  AabeLicenseRecord,
  AabeLicenseCategory,
  AabeRenewalChecklist,
  GapStatus,
} from '@ovds/shared';

import { Permissions } from '../auth/decorators/permissions.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Throttle } from '../common/throttle.decorator';

import { AabeService } from './aabe.service';

@ApiTags('aabe')
@Controller('settings/aabe')
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
export class AabeController {
  constructor(private readonly aabe: AabeService) {}

  // ── Tier classification ────────────────────────────────────────────────────

  /**
   * POST /settings/aabe/classify
   * Classify the company's AABE reporting tier based on revenue, assets, and
   * headcount. Persists the result into the company's ifrsConfig blob.
   * Required fields: annualRevenueEtb, totalAssetsOrLiabilitiesEtb, employeeCount
   */
  @Post('classify')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Classify AABE reporting tier (Directive 804/2013)' })
  async classify(
    @Body() body: AabeClassificationInput & { companyId: string },
  ) {
    const { companyId, ...input } = body;
    const result = await this.aabe.classifyTier(companyId, input);
    return { success: true, data: result };
  }

  /**
   * GET /settings/aabe/classification?companyId=
   * Returns the last-persisted classification without re-computing.
   */
  @Get('classification')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get stored AABE entity tier classification' })
  async getClassification(@Query('companyId') companyId: string) {
    const data = await this.aabe.getClassification(companyId);
    return { success: true, data };
  }

  /**
   * GET /settings/aabe/tier?companyId=
   * Quick tier string lookup (TIER_1 / TIER_2 / TIER_3 / MICRO).
   */
  @Get('tier')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Quick AABE tier lookup' })
  async getTier(@Query('companyId') companyId: string) {
    const tier = await this.aabe.getTier(companyId);
    return { success: true, data: { tier } };
  }

  /**
   * GET /settings/aabe/readiness?companyId=
   * IFRS readiness dashboard enriched with the real AABE tier and required
   * standard codes per Directive 804/2013.
   */
  @Get('readiness')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'IFRS readiness dashboard with AABE tier' })
  async getReadiness(@Query('companyId') companyId: string) {
    const data = await this.aabe.getIfrsReadinessDashboard(companyId);
    return { success: true, data };
  }

  // ── Practitioner licenses ──────────────────────────────────────────────────

  /**
   * GET /settings/aabe/licenses?companyId=&category=
   */
  @Get('licenses')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List AABE practitioner license records' })
  async getLicenses(
    @Query('companyId') companyId: string,
    @Query('category') category?: AabeLicenseCategory,
  ) {
    const data = category
      ? await this.aabe.getLicensesByCategory(companyId, category)
      : await this.aabe.getLicenses(companyId);
    return { success: true, data };
  }

  /**
   * POST /settings/aabe/licenses
   * Create or update a license record.
   */
  @Post('licenses')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create or update an AABE practitioner license record' })
  async upsertLicense(
    @Body() body: Partial<AabeLicenseRecord> & { companyId: string; category: AabeLicenseCategory },
  ) {
    const { companyId, ...dto } = body;
    const data = await this.aabe.upsertLicense(companyId, dto as any);
    return { success: true, data };
  }

  /**
   * DELETE /settings/aabe/licenses/:licenseId?companyId=
   */
  @Delete('licenses/:licenseId')
  @Throttle(THROTTLE_TTL_MS, 5)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete an AABE practitioner license record' })
  async deleteLicense(
    @Param('licenseId') licenseId: string,
    @Query('companyId') companyId: string,
  ) {
    return this.aabe.deleteLicense(companyId, licenseId);
  }

  /**
   * POST /settings/aabe/licenses/:licenseId/renewal-check
   * Check whether a license's annual renewal checklist is complete
   * per Directive No. 1096/2025.
   */
  @Post('licenses/:licenseId/renewal-check')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check AABE license renewal readiness (Directive 1096/2025)' })
  async renewalCheck(
    @Param('licenseId') licenseId: string,
    @Body() body: { companyId: string; checklist: AabeRenewalChecklist },
  ) {
    const data = await this.aabe.checkRenewalReadiness(body.companyId, licenseId, body.checklist);
    return { success: true, data };
  }

  // ── IFRS gap analysis ──────────────────────────────────────────────────────

  /**
   * GET /settings/aabe/gap-analysis?companyId=
   * Returns the IFRS gap checklist for the company's current tier.
   * Any previously-saved item statuses are merged in.
   */
  @Get('gap-analysis')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'IFRS gap analysis checklist (Section 4 of AABE guide)' })
  async getGapAnalysis(@Query('companyId') companyId: string) {
    const data = await this.aabe.getGapAnalysis(companyId);
    return { success: true, data };
  }

  /**
   * PATCH /settings/aabe/gap-analysis/:itemId
   * Update the status of one gap item.
   * Body: { companyId, status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETE' }
   */
  @Patch('gap-analysis/:itemId')
  @Throttle(THROTTLE_TTL_MS, 20)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update IFRS gap item status' })
  async updateGapItemStatus(
    @Param('itemId') itemId: string,
    @Body() body: { companyId: string; status: GapStatus },
  ) {
    const data = await this.aabe.updateGapItemStatus(body.companyId, itemId, body.status);
    return { success: true, data };
  }

  /**
   * GET /settings/aabe/applicable-standards?companyId=
   * Returns which IFRS/IPSAS standards apply for the company's current tier.
   */
  @Get('applicable-standards')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List applicable IFRS/IPSAS standards by AABE tier' })
  async getApplicableStandards(@Query('companyId') companyId: string) {
    const data = await this.aabe.getApplicableStandards(companyId);
    return { success: true, data };
  }

  /**
   * GET /settings/aabe/sme-simplifications
   * Returns the IFRS for SMEs policy simplification rules (Module D).
   */
  @Get('sme-simplifications')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'IFRS for SMEs simplifications vs Full IFRS (Module D)' })
  getSmeSimplifications() {
    const data = this.aabe.getSmeSimplifications();
    return { success: true, data };
  }
}
