import {
  Controller, Get, Post, Body, Delete, Param,
  Headers, Request, Query, UseGuards, HttpCode, HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

import { Permissions } from '../auth/decorators/permissions.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { PrismaService } from '../common/prisma.service';

function cid(h: Record<string, string | undefined>, req: any): string | undefined {
  return (h['x-company-id'] as string | undefined) || req?.user?.companyId;
}

/** Ethiopian regulated sectors as a static reference list. */
const REGULATED_SECTORS = [
  { code: 'BANKING',        name: 'Banking & Financial Services' },
  { code: 'INSURANCE',      name: 'Insurance' },
  { code: 'TELECOMS',       name: 'Telecommunications' },
  { code: 'ENERGY',         name: 'Energy & Utilities' },
  { code: 'HEALTHCARE',     name: 'Healthcare & Pharmaceuticals' },
  { code: 'EDUCATION',      name: 'Education' },
  { code: 'MANUFACTURING',  name: 'Manufacturing & Industry' },
  { code: 'AGRI',           name: 'Agriculture & Food Processing' },
  { code: 'TRANSPORT',      name: 'Transport & Logistics' },
  { code: 'CONSTRUCTION',   name: 'Construction & Real Estate' },
  { code: 'GOVERNMENT',     name: 'Government & Public Sector' },
  { code: 'NGO',            name: 'NGO & Non-Profit' },
];

@ApiTags('offline')
@Controller('offline')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('settings:read')
export class OfflineController {
  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('capabilities')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get offline capabilities' })
  async getCapabilities(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Query('companyId') queryCompanyId?: string,
  ) {
    const companyId = queryCompanyId || cid(h, req);
    
    let pendingSyncCount = 0;
    if (companyId) {
      pendingSyncCount = await this.prisma.syncQueue.count({
        where: { companyId, status: 'PENDING' },
      });
    }

    return {
      success: true,
      data: {
        enabled: true,
        maxQueueSize: parseInt(this.configService.get('OFFLINE_MAX_QUEUE_SIZE', '1000'), 10),
        maxRetries: parseInt(this.configService.get('OFFLINE_MAX_RETRIES', '3'), 10),
        pendingSyncCount,
        regulatedSectors: REGULATED_SECTORS.map(s => s.code),
        canWorkOffline: true,
        requiresResilience: false, // Will be determined by frontend based on company sector
        offlineStorageLimit: 1000,
        syncStrategy: 'BATCH',
      },
    };
  }

  @Get('sla-report')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get offline SLA report' })
  getSlaReport() {
    return { success: true, data: { uptime: 99.9, avgLatency: 0, incidents: 0 } };
  }

  @Get('queued-invoices')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get queued invoices for offline sync' })
  async getQueuedInvoices(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Query('companyId') queryCompanyId?: string,
  ) {
    const companyId = queryCompanyId || cid(h, req);
    if (!companyId) return { success: true, data: [] };

    const items = await this.prisma.syncQueue.findMany({
      where: { companyId, entityType: 'INVOICE' },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return {
      success: true,
      data: items.map(item => ({
        id: item.id,
        companyId: item.companyId,
        invoiceData: item.payload,
        invoiceNumber: JSON.parse(item.payload).invoiceNumber || `INV-${item.entityId.slice(0, 8)}`,
        status: item.status,
        deviceId: JSON.parse(item.payload).deviceId || 'unknown',
        fiscalYear: new Date().getFullYear().toString(),
        sequenceNumber: item.id,
        createdAt: item.createdAt.toISOString(),
        syncedAt: item.status === 'COMPLETED' ? item.updatedAt.toISOString() : undefined,
        syncError: item.lastError || undefined,
      })),
    };
  }

  @Get('regulated-sectors')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get regulated sectors reference list' })
  getRegulatedSectors() {
    return { success: true, data: REGULATED_SECTORS };
  }

  @Post('sync')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trigger offline sync for queued invoices' })
  async triggerSync(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Body() _body: { deviceId?: string; strategy?: string },
  ) {
    const companyId = cid(h, req);
    if (!companyId) return { success: true, data: [] };

    // Get pending sync items
    const pendingItems = await this.prisma.syncQueue.findMany({
      where: { companyId, entityType: 'INVOICE', status: 'PENDING' },
      take: 50,
    });

    const results: Array<Record<string, unknown>> = [];

    for (const item of pendingItems) {
      try {
        // Update to SYNCING
        await this.prisma.syncQueue.update({
          where: { id: item.id },
          data: { status: 'SYNCING', attempts: { increment: 1 } },
        });

        // Here you would implement the actual sync logic
        // For now, we'll simulate success
        await this.prisma.syncQueue.update({
          where: { id: item.id },
          data: { status: 'COMPLETED', lastError: null },
        });

        results.push({ id: item.id, status: 'SYNCED' });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        await this.prisma.syncQueue.update({
          where: { id: item.id },
          data: { status: 'FAILED', lastError: message },
        });
        results.push({ id: item.id, status: 'FAILED', error: message });
      }
    }

    return { success: true, data: results };
  }

  @Delete('queued-invoices/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a queued invoice from offline queue' })
  async deleteQueuedInvoice(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Param('id') id: string,
  ) {
    const companyId = cid(h, req);
    if (!companyId) throw new NotFoundException('companyId is required');

    const existing = await this.prisma.syncQueue.findFirst({
      where: { id, companyId },
    });
    if (!existing) throw new NotFoundException(`Queued invoice ${id} not found`);

    await this.prisma.syncQueue.delete({ where: { id } });

    return { success: true, data: { id, deleted: true } };
  }
}