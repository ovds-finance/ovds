import { Controller, Get, UseGuards, Query, Request, ForbiddenException, BadRequestException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { FraudAlertStatus } from '@ovds/database';
import { SUPER_USER_ROLES } from '@ovds/shared/types/roles';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard , extractUserRoles } from '../auth/guards/roles.guard';
import { PrismaService } from '../common/prisma.service';


export interface OverviewMetrics {
  totalRegisteredTenants: number;
  activeEngagements: number;
  pendingReview: number;
  totalFindings: number;
  criticalFindings: number;
  suspectedFraudAlerts: number;
  confirmedFraudAlerts: number;
}

/**
 * Oversight roles whose authority is scoped to a single audit tenant.
 *
 * `ADMIN` was previously admitted here, but it is the tenant-scoped product
 * administrator: it carries no cross-tenant oversight mandate, and because
 * `auditTenant` / `fraudAlert` have no `companyId` column they are not covered by
 * the tenant scoping interceptor. A tenant administrator could therefore read
 * every other tenant's fraud alerts. It has been removed from this list.
 */
const TENANT_SCOPED_OVERSIGHT_ROLES = ['COMPLIANCE', 'EXTERNAL_AUDITOR'];

@ApiTags('auditor/overview')
@Controller('v1/auditor/overview')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OverviewController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('metrics')
  @Roles(...SUPER_USER_ROLES, ...TENANT_SCOPED_OVERSIGHT_ROLES)
  @ApiOperation({ summary: 'Cross-tenant audit system metrics for oversight supervisors' })
  @ApiResponse({ status: 200, description: 'Returns aggregated auditor platform metrics' })
  @ApiQuery({ name: 'tenantId', required: false, description: 'Filter metrics to a specific tenant' })
  async getGlobalOverview(
    @Request() req: any,
    @Query('tenantId') tenantId?: string,
  ): Promise<OverviewMetrics> {
    if (tenantId && !this.isValidUuid(tenantId)) {
      throw new BadRequestException('Invalid tenantId format');
    }

    const scopedTenantId = this.resolveScope(req, tenantId);
    const engagementWhere = {
      ...(scopedTenantId ? { tenantId: scopedTenantId } : {}),
    };
    const findingWhere = scopedTenantId
      ? { engagement: { tenantId: scopedTenantId } }
      : {};

    const [
      totalTenants,
      activeEngagements,
      underReviewEngagements,
      totalFindings,
      criticalFindings,
      suspectedAlerts,
      confirmedAlerts,
    ] = await (this.prisma.$transaction([
      this.prisma.auditTenant.count(scopedTenantId ? { where: { id: scopedTenantId } } : undefined),
      this.prisma.auditorEngagement.count({
        where: { ...engagementWhere, status: { in: ['PLANNING', 'FIELDWORK', 'REVIEW', 'REPORTING'] } },
      }),
      this.prisma.auditorEngagement.count({ where: { ...engagementWhere, status: 'REVIEW' } }),
      this.prisma.auditorFinding.count({ where: findingWhere }),
      this.prisma.auditorFinding.count({ where: { ...findingWhere, severity: 'CRITICAL' } }),
      this.prisma.fraudAlert.count({
        where: { status: 'SUSPECTED', ...(scopedTenantId ? { tenantId: scopedTenantId } : {}) },
      }),
      this.prisma.fraudAlert.count({
        where: { status: 'CONFIRMED', ...(scopedTenantId ? { tenantId: scopedTenantId } : {}) },
      }),
    ]) as unknown as number[]);

    return {
      totalRegisteredTenants: totalTenants,
      activeEngagements,
      pendingReview: underReviewEngagements,
      totalFindings,
      criticalFindings,
      suspectedFraudAlerts: suspectedAlerts,
      confirmedFraudAlerts: confirmedAlerts,
    };
  }

  @Get('fraud-alerts')
  @Roles(...SUPER_USER_ROLES, ...TENANT_SCOPED_OVERSIGHT_ROLES)
  @ApiOperation({ summary: 'List fraud alerts across all tenants (for oversight)' })
  @ApiResponse({ status: 200, description: 'Returns paginated fraud alerts' })
  @ApiQuery({ name: 'tenantId', required: false, description: 'Restrict results to a single audit tenant' })
  @ApiQuery({ name: 'status', required: false, enum: ['SUSPECTED', 'UNDER_INVESTIGATION', 'CLEARED', 'CONFIRMED'] })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 50 })
  async getFraudAlerts(
    @Request() req: any,
    @Query('tenantId') tenantId?: string,
    @Query('status') status?: FraudAlertStatus,
    @Query('limit') limit = 50,
  ) {
    if (tenantId && !this.isValidUuid(tenantId)) {
      throw new BadRequestException('Invalid tenantId format');
    }

    const scopedTenantId = this.resolveScope(req, tenantId);
    const where = {
      ...(status ? { status } : {}),
      ...(scopedTenantId ? { tenantId: scopedTenantId } : {}),
    };

    const alerts = await this.prisma.fraudAlert.findMany({
      where,
      take: Math.min(Number(limit) || 50, 200),
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        tenantId: true,
        engagementId: true,
        findingId: true,
        title: true,
        description: true,
        riskScore: true,
        ruleTriggered: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return { alerts, count: alerts.length };
  }

  /**
   * Resolve the audit-tenant scope for this request.
   *
   * Super-users may read across every tenant. Tenant-scoped oversight roles
   * (COMPLIANCE, EXTERNAL_AUDITOR) have no cross-tenant mandate, so they must
   * name the tenant they are acting for; the request is refused rather than
   * silently widened to all tenants. Fail-closed is deliberate: a missing
   * `tenantId` used to return every tenant's fraud alerts and findings.
   */
  private resolveScope(req: any, tenantId?: string): string | undefined {
    const roles = extractUserRoles(req?.user);
    const isSuperUserRole = roles.some((role: string) =>
      SUPER_USER_ROLES.some((superRole: string) => superRole === role),
    );
    if (isSuperUserRole) {
      return tenantId;
    }

    if (!tenantId) {
      throw new ForbiddenException(
        'tenantId is required for tenant-scoped oversight roles. Super-users may omit it to read across tenants.',
      );
    }

    return tenantId;
  }

  private isValidUuid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
  }
}