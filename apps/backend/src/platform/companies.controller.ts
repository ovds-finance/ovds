/**
 * CompaniesController — canonical multi-company (tenant) administration.
 *
 * This is the Akaunting-style "Manage Companies" surface:
 *   GET    /companies            list (scoped: super-admins see all,
 *                                everyone else only their own company)
 *   GET    /companies/:id        get one (own company or super-admin)
 *   POST   /companies            create + seed default modules
 *   PATCH  /companies/:id        update own company (or super-admin)
 *   DELETE /companies/:id        hard delete (super-admin only here;
 *                                the legacy /ovds/companies DELETE
 *                                remains for CRM compatibility)
 *   POST   /companies/:id/disable|enable   toggle tenant (super-admin)
 *   POST   /companies/bulk       enable/disable many (super-admin)
 *   GET/POST/DELETE /companies/:id/members  company_user memberships (G1)
 *
 * G4: Company.isActive/disabledAt (migration 20261209000001) — disabled
 * tenants are rejected by TenantContextInterceptor for non-super-admins.
 * G1: memberships live in company_user; User.companyId is the primary
 * company, memberships grant access to additional companies.
 */
import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query, Request,
  UseGuards, HttpCode, HttpStatus, NotFoundException, BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader } from '@nestjs/swagger';
import { PAGINATION_DEFAULT_LIMIT } from '@ovds/shared';
import { isSuperUser } from '@ovds/shared';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { listMembershipCompanyIds } from '../common/company-membership.util';
import { PrismaService } from '../common/prisma.service';
import { invalidateTenantCache } from '../common/tenant-context.middleware';
import { ModuleBootstrapService } from '../core/module-bootstrap.service';

const READ_ROLES = ['ADMIN', 'SUPERADMIN', 'SPURADMIN', 'FINANCE', 'EMPLOYEE', 'ACCOUNTANT'];
const WRITE_ROLES = ['ADMIN', 'SUPERADMIN', 'SPURADMIN'];

/** Fields a company admin may set — never mass-assign arbitrary keys. */
const WRITABLE_FIELDS = [
  'name', 'subdomain', 'type', 'tin', 'vatNumber', 'businessType', 'language',
  'location', 'currencyCode', 'logoUrl', 'fiscalYearStart', 'industry',
  'teamSize', 'environment', 'autoUpdate', 'currentVersion', 'settings',
] as const;

function pickWritable(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of WRITABLE_FIELDS) {
    if (body[key] !== undefined) out[key] = body[key];
  }
  return out;
}

function isSuper(req: any): boolean {
  return isSuperUser(((req?.user?.role ?? '') as string).toUpperCase() as any);
}

@ApiTags('companies')
@ApiHeader({ name: 'x-company-id', required: false })
@Controller('companies')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CompaniesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly moduleBootstrap: ModuleBootstrapService,
  ) {}

  /** Company ids the user belongs to via company_user (G1); [] pre-migration. */
  private async membershipCompanyIds(userId?: string): Promise<string[]> {
    return listMembershipCompanyIds(this.prisma, userId);
  }

  private async assertOwnOrSuper(req: any, companyId: string) {
    if (isSuper(req)) return;
    if (req?.user?.companyId === companyId) return;
    const memberOf = await this.membershipCompanyIds(req?.user?.userId);
    if (!memberOf.includes(companyId)) {
      // 404 (not 403) so company existence is not leaked across tenants.
      throw new NotFoundException(`Company ${companyId} not found`);
    }
  }

  @Get()
  @Roles(...READ_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List companies (super-admins: all; others: own company only)' })
  async list(
    @Request() req: any,
    @Query('page') page = '1',
    @Query('limit') limit = String(PAGINATION_DEFAULT_LIMIT),
    @Query('search') search?: string,
  ) {
    const pg = Math.max(1, parseInt(page, 10) || 1);
    const lm = Math.min(100, Math.max(1, parseInt(limit, 10) || PAGINATION_DEFAULT_LIMIT));

    const where: Record<string, unknown> = {};
    if (!isSuper(req)) {
      // Tenant isolation: primary company (User.companyId) plus any
      // additional memberships (company_user, G1).
      const ownIds = [
        ...new Set(
          [req?.user?.companyId, ...(await this.membershipCompanyIds(req?.user?.userId))].filter(Boolean),
        ),
      ] as string[];
      where.id = ownIds.length ? { in: ownIds } : '__none__';
    }
    if (search) where.name = { contains: search };

    const total = await this.prisma.company.count({ where });
    const select = {
      id: true, name: true, subdomain: true, type: true, tin: true,
      vatNumber: true, currencyCode: true, language: true, location: true,
      logoUrl: true, fiscalYearStart: true, industry: true,
      environment: true, autoUpdate: true, currentVersion: true, createdAt: true,
    };
    let data: any[];
    try {
      data = await this.prisma.company.findMany({
        where,
        skip: (pg - 1) * lm,
        take: lm,
        orderBy: { createdAt: 'desc' },
        select: { ...select, isActive: true, disabledAt: true },
      });
    } catch (err: any) {
      if (err?.code !== 'P2022') throw err; // pre-migration DB (G4): legacy select
      data = await this.prisma.company.findMany({
        where,
        skip: (pg - 1) * lm,
        take: lm,
        orderBy: { createdAt: 'desc' },
        select,
      });
    }
    // House pagination shape (matches OvdsController `paginated()`):
    // { success, data: { data, pagination: { total, page, take, pages } } }
    return {
      success: true,
      data: {
        data,
        pagination: { total, page: pg, take: lm, pages: Math.ceil(total / lm) },
      },
    };
  }

  @Get(':id')
  @Roles(...READ_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get one company (own company or super-admin)' })
  async getOne(@Request() req: any, @Param('id') id: string) {
    await this.assertOwnOrSuper(req, id);
    let data: any;
    try {
      data = await this.prisma.company.findUnique({ where: { id } });
    } catch (err: any) {
      if (err?.code !== 'P2022') throw err; // pre-migration DB (G4): legacy select
      data = await this.prisma.company.findUnique({
        where: { id },
        select: {
          id: true, name: true, subdomain: true, type: true, tin: true,
          vatNumber: true, currencyCode: true, language: true, location: true,
          logoUrl: true, fiscalYearStart: true, industry: true, settings: true,
          environment: true, autoUpdate: true, currentVersion: true, createdAt: true,
        },
      });
    }
    if (!data) throw new NotFoundException(`Company ${id} not found`);
    return { success: true, data };
  }

  @Post()
  @Roles(...WRITE_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a company and seed its default modules' })
  async create(@Body() body: Record<string, unknown>) {
    if (!body?.name || typeof body.name !== 'string') {
      throw new BadRequestException('name is required');
    }
    if (!body?.type || typeof body.type !== 'string') {
      throw new BadRequestException('type is required (e.g. SMALL_BUSINESS, MEDIUM_ENTERPRISE, NGO)');
    }
    const COMPANY_TYPES = ['MANUFACTURING', 'LARGE_ENTERPRISE', 'MEDIUM_ENTERPRISE', 'SMALL_BUSINESS', 'FREELANCER', 'RETAIL', 'WHOLESALE', 'NGO', 'GOVERNMENT'];
    if (!COMPANY_TYPES.includes(body.type)) {
      throw new BadRequestException(`type must be one of: ${COMPANY_TYPES.join(', ')}`);
    }
    const data = pickWritable(body);
    const company = await this.prisma.company.create({ data: data as any });
    // Same default-module seeding as the legacy CRM create path.
    await this.moduleBootstrap.seedDefaultModules(company.id);
    return { success: true, data: company };
  }

  @Patch(':id')
  @Roles(...WRITE_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a company (own company or super-admin)' })
  async update(
    @Request() req: any,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    await this.assertOwnOrSuper(req, id);
    const data = pickWritable(body);
    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No writable fields supplied');
    }
    try {
      const updated = await this.prisma.company.update({ where: { id }, data: data as any });
      return { success: true, data: updated };
    } catch {
      throw new NotFoundException(`Company ${id} not found`);
    }
  }

  @Delete(':id')
  @Roles('SUPERADMIN', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Hard-delete a company (super-admin only; cascades to tenant data)' })
  async remove(@Request() req: any, @Param('id') id: string) {
    if (!isSuper(req)) {
      throw new ForbiddenException('Only super-admins may delete a company via /companies');
    }
    try {
      await this.prisma.company.delete({ where: { id } });
    } catch {
      throw new NotFoundException(`Company ${id} not found`);
    }
    return { success: true };
  }

  @Post('bulk')
  @Roles('SUPERADMIN', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Enable/disable many companies at once (super-admin only)' })
  async bulk(
    @Request() req: any,
    @Body() body: { ids?: string[]; isActive?: boolean },
  ) {
    if (!isSuper(req)) {
      throw new ForbiddenException('Only super-admins may bulk enable/disable companies');
    }
    const ids = Array.isArray(body?.ids) ? body.ids.filter((x) => typeof x === 'string' && x) : [];
    if (!ids.length) throw new BadRequestException('ids (non-empty array) is required');
    if (typeof body?.isActive !== 'boolean') {
      throw new BadRequestException('isActive (boolean) is required');
    }
    const res = await this.prisma.company.updateMany({
      where: { id: { in: ids } },
      data: { isActive: body.isActive, disabledAt: body.isActive ? null : new Date() },
    });
    for (const cid of ids) invalidateTenantCache(cid);
    return { success: true, data: { updated: res.count } };
  }

  @Post(':id/disable')
  @Roles('SUPERADMIN', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Disable a company tenant (super-admin only)' })
  async disable(@Request() req: any, @Param('id') id: string) {
    return this.setCompanyActive(req, id, false);
  }

  @Post(':id/enable')
  @Roles('SUPERADMIN', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Re-enable a company tenant (super-admin only)' })
  async enable(@Request() req: any, @Param('id') id: string) {
    return this.setCompanyActive(req, id, true);
  }

  private async setCompanyActive(req: any, id: string, isActive: boolean) {
    if (!isSuper(req)) {
      throw new ForbiddenException('Only super-admins may enable/disable companies');
    }
    try {
      const data = await this.prisma.company.update({
        where: { id },
        data: { isActive, disabledAt: isActive ? null : new Date() },
      });
      invalidateTenantCache(id);
      return { success: true, data };
    } catch {
      throw new NotFoundException(`Company ${id} not found`);
    }
  }

  @Get(':id/members')
  @Roles(...READ_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List company members (company_user rows, G1)' })
  async listMembers(
    @Request() req: any,
    @Param('id') id: string,
    @Query('page') page = '1',
    @Query('limit') limit = '50',
  ) {
    await this.assertOwnOrSuper(req, id);
    const pg = Math.max(1, parseInt(page, 10) || 1);
    const lm = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
    try {
      const [rows, total] = await Promise.all([
        this.prisma.companyUser.findMany({
          where: { companyId: id },
          include: {
            user: { select: { id: true, email: true, username: true, role: true, isActive: true } },
          },
          orderBy: { createdAt: 'asc' },
          skip: (pg - 1) * lm,
          take: lm,
        }),
        this.prisma.companyUser.count({ where: { companyId: id } }),
      ]);
      return {
        success: true,
        data: { data: rows, pagination: { total, page: pg, take: lm, pages: Math.ceil(total / lm) } },
      };
    } catch (err: any) {
      if (err?.code === 'P2021') {
        throw new BadRequestException(
          'company_user table not migrated yet — run migration 20261209000001_add_companyuser_and_company_active',
        );
      }
      throw err;
    }
  }

  @Post(':id/members')
  @Roles(...WRITE_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a user to a company (optionally with per-company role)' })
  async addMember(
    @Request() req: any,
    @Param('id') id: string,
    @Body() body: { userId?: string; role?: string },
  ) {
    await this.assertOwnOrSuper(req, id);
    const userId = body?.userId;
    if (!userId || typeof userId !== 'string') {
      throw new BadRequestException('userId is required');
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new BadRequestException(`User ${userId} not found`);
    const role = typeof body.role === 'string' && body.role ? body.role.toUpperCase() : 'EMPLOYEE';
    try {
      const data = await this.prisma.companyUser.upsert({
        where: { userId_companyId: { userId, companyId: id } },
        create: { userId, companyId: id, role },
        update: { role },
      });
      invalidateTenantCache(id, userId);
      return { success: true, data };
    } catch (err: any) {
      if (err?.code === 'P2021' || err?.code === 'P2003') {
        throw new BadRequestException(
          'Membership write failed — ensure migration 20261209000001 is applied and the company exists',
        );
      }
      throw err;
    }
  }

  @Delete(':id/members/:userId')
  @Roles(...WRITE_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove a user from a company (idempotent)' })
  async removeMember(
    @Request() req: any,
    @Param('id') id: string,
    @Param('userId') userId: string,
  ) {
    await this.assertOwnOrSuper(req, id);
    try {
      await this.prisma.companyUser.delete({
        where: { userId_companyId: { userId, companyId: id } },
      });
    } catch (err: any) {
      if (err?.code === 'P2021') {
        throw new BadRequestException(
          'company_user table not migrated yet — run migration 20261209000001_add_companyuser_and_company_active',
        );
      }
      if (err?.code !== 'P2025') throw err; // already not a member — idempotent
    }
    invalidateTenantCache(id, userId);
    return { success: true };
  }
}
