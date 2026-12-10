/**
 * AppstoreController — real Prisma-backed app store.
 *
 * Queries the App and AppInstallation models so that companies can browse,
 * install, configure, and uninstall apps from the in-product app store.
 */
import {
  Controller, Get, Post, Body, Patch, Delete, Param,
  Headers, Request, Query, UseGuards, HttpCode, HttpStatus,
  NotFoundException, BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader } from '@nestjs/swagger';
import { isSuperUser } from '@ovds/shared';

import { Permissions } from '../auth/decorators/permissions.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { PrismaService } from '../common/prisma.service';

function cid(h: Record<string, string | undefined>, req: any): string | undefined {
  return (h['x-company-id'] as string | undefined) || req?.user?.companyId;
}

@ApiTags('appstore')
@ApiHeader({ name: 'x-company-id', required: false })
@Controller('appstore')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('apps:read')
export class AppstoreController {
  constructor(private readonly prisma: PrismaService) {}

  // ── App catalogue ─────────────────────────────────────────────────────────

  @Get('apps')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List available apps in the catalogue' })
  async getApps(
    @Query('category') category?: string,
    @Query('search') search?: string,
    @Query('free') free?: string,
  ) {
    const where: Record<string, unknown> = { isActive: true };
    if (category)             where.category = category;
    if (free === 'true')      where.isFree   = true;
    if (search) {
      where.OR = [
        { name:        { contains: search } },
        { description: { contains: search } },
        { category:    { contains: search } },
      ];
    }
    const data = await this.prisma.app.findMany({
      where,
      orderBy: [{ downloads: 'desc' }, { name: 'asc' }],
      select: {
        id: true, name: true, slug: true, description: true,
        version: true, category: true, isFree: true, price: true,
        rating: true, downloads: true, developer: true, iconUrl: true,
        createdAt: true,
      },
    });
    return { success: true, data };
  }

  @Get('apps/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a single app by ID or slug' })
  async getApp(@Param('id') id: string) {
    const app = await this.prisma.app.findFirst({
      where: { OR: [{ id }, { slug: id }], isActive: true },
    });
    if (!app) throw new NotFoundException(`App ${id} not found`);
    return { success: true, data: app };
  }

  @Post('apps')
  @Permissions('apps:admin')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create or update a catalogue app by slug (catalogue reconciliation)' })
  async upsertApp(@Request() req: any, @Body() body: {
    slug?: string;
    name?: string;
    description?: string;
    version?: string;
    category?: string;
    isFree?: boolean;
    price?: number;
    developer?: string;
    downloadUrl?: string;
    iconUrl?: string;
    isActive?: boolean;
  }) {
    // App rows are global (no companyId): catalogue administration is a
    // platform operation — tenant ADMINs holding `apps:admin` must not be
    // able to reprice or replace entries for every tenant.
    if (!isSuperUser(((req?.user?.role ?? '') as string).toUpperCase() as any)) {
      throw new ForbiddenException('Only platform super-admins may modify the app catalogue');
    }
    const slug = (body?.slug || '').trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
      throw new BadRequestException('slug is required and must match ^[a-z0-9][a-z0-9-]*$');
    }
    if (!body.name) throw new BadRequestException('name is required');

    const price = body.price !== undefined ? Number(body.price) : undefined;
    if (price !== undefined && (!Number.isFinite(price) || price < 0)) {
      throw new BadRequestException('price must be a non-negative number');
    }
    // isFree is derived from the effective price (new price wins, else the
    // stored price) so rows can never be paid-but-free or free-but-priced.
    const existing = price === undefined
      ? await this.prisma.app.findUnique({ where: { slug }, select: { price: true } })
      : null;
    const effectivePrice = price ?? Number(existing?.price ?? 0);
    if (body.isFree !== undefined && body.isFree !== (effectivePrice <= 0)) {
      throw new BadRequestException(
        `isFree=${body.isFree} contradicts price ${effectivePrice} — isFree is derived from price`,
      );
    }
    const isFree = effectivePrice <= 0;

    try {
      const data = await this.prisma.app.upsert({
        where: { slug },
        create: {
          slug,
          name: body.name,
          description: body.description ?? null,
          version: body.version ?? '1.0.0',
          category: body.category ?? 'GENERAL',
          isFree,
          price: price ?? 0,
          developer: body.developer ?? null,
          downloadUrl: body.downloadUrl ?? null,
          iconUrl: body.iconUrl ?? null,
          isActive: body.isActive ?? true,
        },
        update: {
          name: body.name,
          ...(body.description !== undefined ? { description: body.description } : {}),
          ...(body.version !== undefined ? { version: body.version } : {}),
          ...(body.category !== undefined ? { category: body.category } : {}),
          isFree,
          ...(price !== undefined ? { price } : {}),
          ...(body.developer !== undefined ? { developer: body.developer } : {}),
          ...(body.downloadUrl !== undefined ? { downloadUrl: body.downloadUrl } : {}),
          ...(body.iconUrl !== undefined ? { iconUrl: body.iconUrl } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        },
      });
      return { success: true, data };
    } catch (err: any) {
      throw new BadRequestException(`App upsert failed for slug "${slug}": ${err?.message ?? err}`);
    }
  }

  // ── Installations ─────────────────────────────────────────────────────────

  @Get('installations')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List installed apps for the company' })
  async getInstallations(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Query('status') status?: string,
  ) {
    const companyId = cid(h, req);
    if (!companyId) return { success: true, data: [] };

    const where: Record<string, unknown> = { companyId };
    if (status) where.status = status;

    const data = await this.prisma.appInstallation.findMany({
      where,
      include: {
        app: {
          select: {
            id: true, name: true, slug: true, description: true,
            version: true, category: true, iconUrl: true,
          },
        },
      },
      orderBy: { installedAt: 'desc' },
    });
    return { success: true, data };
  }

  @Get('installations/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get an installation record by ID' })
  async getInstallation(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Param('id') id: string,
  ) {
    const companyId = cid(h, req);
    const where: Record<string, unknown> = { id };
    if (companyId) where.companyId = companyId;
    const data = await this.prisma.appInstallation.findFirst({
      where,
      include: { app: true },
    });
    if (!data) throw new NotFoundException(`Installation ${id} not found`);
    return { success: true, data };
  }

  @Post('installations')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Install an app for the company' })
  async installApp(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Body() body: { appId: string; config?: Record<string, unknown> },
  ) {
    const companyId = cid(h, req);
    if (!companyId) throw new BadRequestException('x-company-id header or authenticated company is required');
    if (!body.appId) throw new BadRequestException('appId is required');

    const app = await this.prisma.app.findFirst({ where: { OR: [{ id: body.appId }, { slug: body.appId }], isActive: true } });
    if (!app) throw new NotFoundException(`App ${body.appId} not found or not active`);

    // Paid apps are entitled via gateway checkout (the module-checkout
    // webhook creates the ACTIVE installation). Reject direct installs of
    // paid apps unless an ACTIVE installation already exists (purchased)
    // or the caller is a super-admin operating on the tenant.
    const isPaid = !app.isFree && Number((app as any).price ?? 0) > 0;
    if (isPaid) {
      const role = ((req?.user?.role ?? '') as string).toUpperCase();
      if (!isSuperUser(role as any)) {
        const existing = await this.prisma.appInstallation.findFirst({
          where: { companyId, appId: app.id, status: 'ACTIVE' },
          select: { id: true },
        });
        if (!existing) {
          throw new ForbiddenException(
            'This is a paid app. Complete checkout via POST /payments/chapa/module-checkout or POST /payments/telebirr/module-checkout first.',
          );
        }
      }
    }

    // Upsert — re-activating a previously uninstalled app
    const data = await this.prisma.appInstallation.upsert({
      where: { companyId_appId: { companyId, appId: app.id } },
      create: {
        companyId,
        appId: app.id,
        version: app.version,
        status: 'ACTIVE',
        config: body.config ? JSON.stringify(body.config) : null,
        installedBy: (req?.user?.userId as string | undefined) ?? 'system',
      } as any,
      update: {
        status: 'ACTIVE',
        version: app.version,
        config: body.config ? JSON.stringify(body.config) : undefined,
        updatedAt: new Date(),
      } as any,
      include: { app: { select: { id: true, name: true, slug: true, version: true, iconUrl: true } } },
    });

    // Increment download counter (fire-and-forget)
    this.prisma.app.update({ where: { id: app.id }, data: { downloads: { increment: 1 } } as any }).catch(() => undefined);

    return { success: true, data };
  }

  @Patch('installations/:id/config')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update installation config' })
  async updateInstallationConfig(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    const companyId = cid(h, req);
    const existing = await this.prisma.appInstallation.findFirst({
      where: { id, ...(companyId ? { companyId } : {}) },
    });
    if (!existing) throw new NotFoundException(`Installation ${id} not found`);
    const data = await this.prisma.appInstallation.update({
      where: { id },
      data: { config: JSON.stringify(body) } as any,
    });
    return { success: true, data };
  }

  @Delete('installations/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Uninstall an app (sets status to DISABLED)' })
  async uninstallApp(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Param('id') id: string,
  ) {
    const companyId = cid(h, req);
    const existing = await this.prisma.appInstallation.findFirst({
      where: { id, ...(companyId ? { companyId } : {}) },
    });
    if (!existing) throw new NotFoundException(`Installation ${id} not found`);
    // Soft-disable rather than hard-delete to preserve audit trail
    await this.prisma.appInstallation.update({
      where: { id },
      data: { status: 'DISABLED' } as any,
    });
    return { success: true };
  }
}
