import { Injectable, BadRequestException } from '@nestjs/common';

import { PrismaService } from '../common/prisma.service';

/**
 * System-administration operations extracted from SettingsService:
 * audit logs, user admin, system info / maintenance mode,
 * control-panel stats, and legacy migration.
 */
@Injectable()
export class SettingsAdminService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Audit logs ─────────────────────────────────────────────────────────────

  async getAuditLogs(params: { companyId?: string; search?: string; page: number; limit: number }) {
    const { companyId, search, page, limit } = params;
    const take = Math.min(limit, 100);
    const skip = (page - 1) * take;
    const where: Record<string, unknown> = {};
    if (companyId) where['companyId'] = companyId;
    if (search) where['action'] = { contains: search };
    const [rows, total] = await Promise.all([
      (this.prisma as any).auditLog.findMany({
        where, orderBy: { createdAt: 'desc' }, take, skip,
        select: { id: true, action: true, userId: true, companyId: true, details: true, createdAt: true },
      }),
      (this.prisma as any).auditLog.count({ where }),
    ]);
    return {
      success: true,
      data: { data: rows, pagination: { total, page, take, pages: Math.ceil(total / take) } },
    };
  }

  // ── Users ──────────────────────────────────────────────────────────────────

  async adminListUsers(params: { page: number; limit: number; search?: string }) {
    const { page, limit, search } = params;
    const take = Math.min(limit, 100);
    const skip = (page - 1) * take;
    const where: Record<string, unknown> = search
      ? { OR: [{ username: { contains: search } }, { email: { contains: search } }] }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where, take, skip, orderBy: { createdAt: 'desc' },
        select: { id: true, username: true, email: true, role: true, companyId: true, createdAt: true },
      }),
      this.prisma.user.count({ where }),
    ]);
    return {
      success: true,
      data: { data: rows, pagination: { total, page, take, pages: Math.ceil(total / take) } },
    };
  }

  async adminInviteUser(body: Record<string, unknown>): Promise<{ success: true; data: unknown }> {
    const { email, role, companyId } = body as { email?: string; role?: string; companyId?: string };
    if (!email) throw new BadRequestException('email is required');
    const key = `pending_invite_${Date.now()}`;
    const value = JSON.stringify({ email, role: role ?? 'EMPLOYEE', companyId: companyId ?? null, invitedAt: new Date().toISOString() });
    await this.prisma.settingValue.create({ data: { key, value, scope: 'invite', companyId: companyId ?? null } });
    return { success: true, data: { email, role, companyId, status: 'pending' } };
  }

  async adminUpdateUser(id: string, body: Record<string, unknown>): Promise<{ success: true; data: unknown }> {
    const { password: _pw, ...safe } = body as any;
    const updated = await this.prisma.user.update({ where: { id }, data: safe });
    return { success: true, data: updated };
  }

  async adminRemoveUser(id: string): Promise<{ success: true }> {
    await this.prisma.user.delete({ where: { id } });
    return { success: true };
  }

  // ── System info & maintenance mode ─────────────────────────────────────────

  async getSystemInfo() {
    const [companyCount, userCount] = await Promise.all([
      this.prisma.company.count(),
      this.prisma.user.count(),
    ]);
    const maintenance = await this.prisma.settingValue.findFirst({ where: { key: 'system_maintenance_mode', companyId: null } });
    return {
      success: true,
      data: {
        nodeVersion: process.version,
        env: process.env['NODE_ENV'] ?? 'development',
        uptime: process.uptime(),
        companyCount,
        userCount,
        maintenanceMode: maintenance?.value === 'true',
        timestamp: new Date().toISOString(),
      },
    };
  }

  async setMaintenanceMode(enabled: boolean) {
    const key = 'system_maintenance_mode';
    const existing = await this.prisma.settingValue.findFirst({ where: { key, companyId: null } });
    if (existing) {
      await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value: String(enabled) } });
    } else {
      await this.prisma.settingValue.create({ data: { key, value: String(enabled), scope: 'system' } });
    }
    return { success: true, data: { maintenanceMode: enabled } };
  }

  // ── Central control panel ──────────────────────────────────────────────────

  async getCentralControlPanel() {
    const companyCount = await this.prisma.company.count();
    const userCount    = await this.prisma.user.count();
    const invoiceCount = await this.prisma.invoice.count();
    const billCount    = await this.prisma.bill.count();
    return {
      success: true,
      data: {
        stats: { companies: companyCount, users: userCount, invoices: invoiceCount, bills: billCount },
        health: { ok: true },
      },
    };
  }

  async getCentralControlPanelForCompany(companyId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, name: true, settings: true },
    });
    if (!company) return { success: false, data: null };
    const invoiceCount = await this.prisma.invoice.count({ where: { companyId } });
    const billCount    = await this.prisma.bill.count({ where: { companyId } });
    const userCount    = await this.prisma.user.count({ where: { companyId } });
    let settings: Record<string, unknown> = {};
    try { settings = company.settings ? JSON.parse(company.settings) : {}; } catch { settings = {}; }
    return {
      success: true,
      data: {
        companyId: company.id,
        companyName: company.name,
        stats: { invoices: invoiceCount, bills: billCount, users: userCount },
        settings,
        health: { ok: true },
      },
    };
  }

  async updateCentralControlPanelSection(companyId: string, section: string, data: Record<string, unknown>) {
    const company = await this.prisma.company.findUnique({ where: { id: companyId }, select: { id: true, settings: true } });
    if (!company) return { success: false, data: null };
    let settings: Record<string, unknown> = {};
    try { settings = company.settings ? JSON.parse(company.settings) : {}; } catch { settings = {}; }
    settings[section] = { ...(settings[section] as Record<string, unknown> ?? {}), ...data };
    await this.prisma.company.update({ where: { id: companyId }, data: { settings: JSON.stringify(settings) } });
    return { success: true, data: { companyId, section, settings } };
  }

  async migrateLegacySettings(companyId: string) {
    const legacy = await this.prisma.systemsetting.findMany();
    let migrated = 0;
    for (const row of legacy) {
      const existing = await this.prisma.settingValue.findFirst({ where: { key: row.key, companyId } });
      if (!existing) {
        await this.prisma.settingValue.create({ data: { key: row.key, value: row.value, companyId, scope: 'migrated' } });
        migrated++;
      }
    }
    return { success: true, data: { migrated, companyId } };
  }

  // ── Unified control node ───────────────────────────────────────────────────

  async getUnifiedControlNode(query: Record<string, string>) {
    const companyId = query.companyId;
    const company = companyId
      ? await this.prisma.company.findUnique({ where: { id: companyId } })
      : await this.prisma.company.findFirst({ orderBy: { createdAt: 'desc' } });

    const modules = await this.prisma.moduleSetting.findMany();
    const nodeStatus: Record<string, string> = {};
    if (company) {
      const lastInvoice = await this.prisma.invoice.findFirst({
        where: { companyId: company.id },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      });
      if (lastInvoice) nodeStatus.lastInvoiceAt = lastInvoice.createdAt.toISOString();
    }
    return {
      success: true,
      data: {
        companyId: company?.id ?? null,
        nodeStatus,
        health: { ok: true, details: {} },
        modules: modules.map(m => ({ id: m.moduleName, status: 'active' })),
        lastSyncAt: new Date().toISOString(),
      },
    };
  }
}
