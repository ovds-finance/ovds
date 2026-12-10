import { Controller, Get, Post, Body, UseGuards, HttpCode, HttpStatus, Logger, Query, Request } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PrismaService } from '../common/prisma.service';
import { AirGappedLicenseService } from '../core/licensing/air-gapped-license.service';

/**
 * LicenseController
 *
 * Health and status endpoints for the offline license verification system.
 * Used by:
 *   - On-premise deployments to verify license validity without cloud telemetry
 *   - Admin dashboards to display license expiry and module entitlements
 *   - CI/CD pipelines to verify license provisioning
 */
@ApiTags('license')
@Controller('platform/license')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LicenseController {
  private readonly logger = new Logger(LicenseController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly licenseService: AirGappedLicenseService,
  ) {}

  // ── /platform/license/status ───────────────────────────────────────────────
  // Returns the current license status for the authenticated user's company.
  // On-premise single-tenant: returns the single company's license.
  // Cloud SaaS: returns the license for the x-company-id tenant.
  @Get('status')
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Current license status for the company' })
  async getLicenseStatus(@Query('companyId') companyId?: string) {
    const targetCompanyId = companyId || undefined;

    const license = await this.prisma.licenseActivation.findFirst({
      where: targetCompanyId ? { companyId: targetCompanyId, isValid: true } : { isValid: true },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        licenseKey: true,
        expiresAt: true,
        isValid: true,
        registeredModules: true,
        createdAt: true,
      },
    });

    if (!license) {
      return {
        success: true,
        data: {
          hasActiveLicense: false,
          message: 'No active license found for this company.',
        },
      };
    }

    const now = new Date();
    const isExpired = license.expiresAt ? license.expiresAt < now : false;
    const daysRemaining = license.expiresAt
      ? Math.max(0, Math.ceil((license.expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
      : null;

    let modules: string[] = [];
    try {
      modules = JSON.parse(license.registeredModules || '[]');
    } catch {
      modules = [];
    }

    return {
      success: true,
      data: {
        hasActiveLicense: license.isValid && !isExpired,
        licenseKey: license.licenseKey.slice(0, 8) + '...' + license.licenseKey.slice(-4),
        expiresAt: license.expiresAt?.toISOString() || null,
        isExpired,
        daysRemaining,
        registeredModules: modules,
        activatedAt: license.createdAt.toISOString(),
      },
    };
  }

  // ── /platform/license/verify ───────────────────────────────────────────────
  // Verifies the offline license signature without hitting any external service.
  // Returns the cryptographic verification result for air-gapped deployments.
  @Get('verify')
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify offline license signature (air-gapped)' })
  async verifyLicense(@Query('companyId') companyId?: string) {
    const targetCompanyId = companyId || undefined;

    const license = await this.prisma.licenseActivation.findFirst({
      where: { ...(targetCompanyId ? { companyId: targetCompanyId } : {}), isValid: true },
      orderBy: { createdAt: 'desc' },
    });

    if (!license) {
      return {
        success: false,
        data: {
          verified: false,
          reason: 'No active license found.',
        },
      };
    }

    const hasPublicKey = !!process.env.OFFLINE_PUBLIC_KEY;
    if (!hasPublicKey) {
      return {
        success: true,
        data: {
          verified: false,
          hasPublicKey: false,
          reason: 'OFFLINE_PUBLIC_KEY is not set — signature verification is disabled.',
          licenseId: license.id,
          expiresAt: license.expiresAt?.toISOString() || null,
        },
      };
    }

    // Real offline RSA-SHA256 verification of the stored key against its
    // bound company (previously this endpoint only reported whether a
    // public key was configured).
    const result = this.licenseService.verifyLicense(license.licenseKey, license.companyId);
    const expired = license.expiresAt ? license.expiresAt < new Date() : false;

    let modules: string[] = [];
    try {
      modules = JSON.parse(license.registeredModules || '[]');
    } catch {
      modules = [];
    }

    return {
      success: true,
      data: {
        verified: result.valid && !expired,
        hasPublicKey: true,
        reason: result.valid
          ? expired
            ? 'Signature valid but license is expired.'
            : 'Signature verified offline (RSA-SHA256).'
          : 'Signature verification failed (invalid key, company mismatch, or expired payload).',
        licenseId: license.id,
        companyId: license.companyId,
        expiresAt: license.expiresAt?.toISOString() || null,
        isExpired: expired,
        registeredModules: modules,
      },
    };
  }

  // ── /platform/license/refresh ─────────────────────────────────────────────
  // Re-verifies the stored offline license and re-applies its entitlements
  // (CompanyModule upserts), optionally merging modules unlocked on the
  // central SaaS when CENTRAL_SAAS_URL is configured. Fully fail-soft:
  // an unreachable central server never blocks local (grace) entitlements.
  @Post('refresh')
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Re-verify stored license, re-apply entitlements, optionally sync central unlocks' })
  async refreshLicense(
    @Request() req: any,
    @Query('companyId') companyId?: string,
    @Body() body?: { licenseKey?: string },
  ) {
    const targetCompanyId = companyId || req?.user?.companyId || undefined;

    const license = await this.prisma.licenseActivation.findFirst({
      where: {
        ...(targetCompanyId ? { companyId: targetCompanyId } : {}),
        ...(body?.licenseKey ? { licenseKey: body.licenseKey } : {}),
        isValid: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!license) {
      return {
        success: true,
        data: { refreshed: false, reason: 'No stored license found to refresh.' },
      };
    }

    const result = this.licenseService.verifyLicense(license.licenseKey, license.companyId);
    if (!result.valid) {
      return {
        success: true,
        data: {
          refreshed: false,
          reason: 'Stored license failed offline RSA-SHA256 verification.',
          licenseId: license.id,
          companyId: license.companyId,
        },
      };
    }

    let modules: string[] = [];
    try {
      modules = JSON.parse(license.registeredModules || '[]');
    } catch {
      modules = [];
    }

    // Optional central sync: merge unlocks purchased on the SaaS side.
    let centralSync: 'applied' | 'unreachable' | 'not-configured' = 'not-configured';
    const centralUrl = process.env.CENTRAL_SAAS_URL;
    if (centralUrl) {
      try {
        const res = await fetch(`${centralUrl.replace(/\/+$/, '')}/v1/licensing/refresh-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ licenseKey: license.licenseKey, companyId: license.companyId }),
          signal: AbortSignal.timeout(5000),
        });
        const payload: any = res.ok ? await res.json().catch(() => null) : null;
        const unlocked: string[] = Array.isArray(payload?.data?.unlockedModules)
          ? payload.data.unlockedModules
          : Array.isArray(payload?.unlockedModules)
            ? payload.unlockedModules
            : [];
        if (unlocked.length > 0) {
          modules = [...new Set([...modules, ...unlocked])];
          await this.prisma.licenseActivation.update({
            where: { id: license.id },
            data: { registeredModules: JSON.stringify(modules) },
          });
        }
        centralSync = 'applied';
      } catch (err) {
        centralSync = 'unreachable';
        this.logger.warn(
          `Central license sync unreachable (${(err as Error).message}) — applying local entitlements (grace).`,
        );
      }
    }

    for (const moduleKey of modules) {
      await this.prisma.companyModule.upsert({
        where: { companyId_moduleKey: { companyId: license.companyId, moduleKey } },
        create: { companyId: license.companyId, moduleKey, isEnabled: true },
        update: { isEnabled: true },
      });
    }

    return {
      success: true,
      data: {
        refreshed: true,
        companyId: license.companyId,
        licenseId: license.id,
        expiresAt: license.expiresAt?.toISOString() || null,
        registeredModules: modules,
        centralSync,
      },
    };
  }
}
