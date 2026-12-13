import { Injectable } from '@nestjs/common';

import { PrismaService } from '../common/prisma.service';

import type { SaveSecurityPolicyDto, TestSecurityPolicyDto } from './dto/security-policy.dto';
import { SecurityPolicyService } from './security-policy.service';
import { SettingsAdminService } from './settings-admin.service';
import { SettingsCatalogService } from './settings-catalog.service';
import { SmtpService } from './smtp.service';

/**
 * Core settings service. Thin orchestrator — delegates to focused services:
 *   SmtpService            → email/SMTP config & AES-256-GCM at-rest encryption
 *   SecurityPolicyService  → ABAC per-tenant security policies
 *   SettingsAdminService   → system admin (audit logs, users, control panel, maintenance)
 *   SettingsCatalogService → catalog categories / groups / definitions / values
 *
 * This file owns: global key-value settings, scoped settings, company settings,
 * IFRS settings, merge-sources, and module enable/disable.
 */
@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    readonly smtp: SmtpService,
    readonly securityPolicy: SecurityPolicyService,
    readonly admin: SettingsAdminService,
    readonly catalog: SettingsCatalogService,
  ) {}

  // ── Core key-value settings ────────────────────────────────────────────────

  async getSettings() {
    const values = await this.prisma.settingValue.findMany({ where: { companyId: null }, orderBy: { key: 'asc' } });
    const result: Record<string, string> = {};
    for (const v of values) result[v.key] = v.value;
    return { success: true, data: result };
  }

  async saveSettings(body: Record<string, unknown>) {
    const entries = Array.isArray(body) ? body : [body];
    for (const entry of entries as Record<string, string>[]) {
      if (!entry.key) continue;
      const existing = await this.prisma.settingValue.findFirst({ where: { key: entry.key, companyId: null } });
      if (existing) {
        await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value: String(entry.value ?? ''), updatedAt: new Date() } });
      } else {
        await this.prisma.settingValue.create({ data: { key: entry.key, value: String(entry.value ?? ''), scope: 'global' } });
      }
    }
    const values = await this.prisma.settingValue.findMany({ where: { companyId: null }, orderBy: { key: 'asc' } });
    const result: Record<string, string> = {};
    for (const v of values) result[v.key] = v.value;
    return { success: true, data: result };
  }

  async exportSettings() {
    const [values, categories, groups, definitions, modules, roles] = await Promise.all([
      this.prisma.settingValue.findMany({ orderBy: { key: 'asc' } }),
      this.prisma.settingCategory.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.settingGroup.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.setting.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.moduleSetting.findMany(),
      this.prisma.roleDefinition.findMany({ orderBy: { name: 'asc' } }),
    ]);
    return { success: true, data: { values, categories, groups, definitions, modules, roles, exportedAt: new Date().toISOString() } };
  }

  async getCatalog() {
    const categories = await this.prisma.settingCategory.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { groups: { orderBy: { sortOrder: 'asc' } }, settings: { orderBy: { sortOrder: 'asc' } } },
    });
    return { success: true, data: categories };
  }

  async getModules() {
    const modules   = await this.prisma.moduleSetting.findMany({ orderBy: { moduleName: 'asc' } });
    const companies = await this.prisma.companyModule.findMany({ include: { module: true }, orderBy: { companyId: 'asc' } });
    return { success: true, data: { moduleSettings: modules, companyModules: companies } };
  }

  async getRoles() {
    const roles       = await this.prisma.roleDefinition.findMany({ orderBy: { name: 'asc' }, include: { rolePermissions: { include: { permission: true } } } });
    const permissions = await this.prisma.permission.findMany({ orderBy: { name: 'asc' } });
    return { success: true, data: { roles, permissions } };
  }

  async getInputs() {
    const inputs = await this.prisma.settingInput.findMany({ orderBy: { sortOrder: 'asc' } });
    return { success: true, data: inputs };
  }

  async getTemplates() {
    const templates = await this.prisma.setting.findMany({ where: { isGlobal: true }, orderBy: { sortOrder: 'asc' } });
    return { success: true, data: templates };
  }

  async getProfile() {
    const company = await this.prisma.company.findFirst({
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, type: true, tin: true, vatNumber: true, businessType: true,
                language: true, location: true, currencyCode: true, logoUrl: true,
                fiscalYearStart: true, industry: true, teamSize: true, settings: true },
    });
    return { success: true, data: company };
  }

  // ── Scoped settings (key-prefix approach) ──────────────────────────────────

  async getScopedSettings(scope: string, companyId?: string): Promise<{ success: true; data: Record<string, string> }> {
    const prefix = `${scope}_`;
    const rows = await this.prisma.settingValue.findMany({
      where: { key: { startsWith: prefix }, companyId: companyId ?? null },
      orderBy: { key: 'asc' },
    });
    const data: Record<string, string> = {};
    for (const r of rows) data[r.key.slice(prefix.length)] = r.value;
    return { success: true, data };
  }

  async updateScopedSettings(scope: string, body: Record<string, unknown>): Promise<{ success: true; data: Record<string, string> }> {
    const { companyId: rawCid, ...rest } = body;
    const companyId = typeof rawCid === 'string' ? rawCid : undefined;
    const prefix = `${scope}_`;
    for (const [k, v] of Object.entries(rest)) {
      if (v === undefined) continue;
      const key   = k.startsWith(prefix) ? k : `${prefix}${k}`;
      const value = String(v ?? '');
      const existing = await this.prisma.settingValue.findFirst({ where: { key, companyId: companyId ?? null } });
      if (existing) {
        await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value } });
      } else {
        await this.prisma.settingValue.create({ data: { key, value, scope, companyId: companyId ?? null } });
      }
    }
    return this.getScopedSettings(scope, companyId);
  }

  // ── Company settings ───────────────────────────────────────────────────────

  async getCompanySettings(companyId?: string): Promise<{ success: true; data: Record<string, string> }> {
    const company = await this.prisma.company.findFirst({
      where: companyId ? { id: companyId } : undefined,
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, language: true, currencyCode: true, fiscalYearStart: true, settings: true },
    });
    if (!company) return { success: true, data: {} };
    let extra: Record<string, string> = {};
    try { extra = company.settings ? JSON.parse(company.settings) : {}; } catch { extra = {}; }
    return {
      success: true,
      data: { name: company.name, language: company.language ?? 'en',
              currencyCode: company.currencyCode ?? 'ETB', fiscalYearStart: String(company.fiscalYearStart ?? 2024), ...extra },
    };
  }

  async updateCompanySettings(body: Record<string, unknown>): Promise<{ success: true; data: Record<string, string> }> {
    const { companyId: rawCid, ...rest } = body;
    const companyId = typeof rawCid === 'string' ? rawCid : undefined;
    const company = await this.prisma.company.findFirst({
      where: companyId ? { id: companyId } : undefined,
      orderBy: { createdAt: 'desc' },
      select: { id: true, settings: true },
    });
    if (!company) return { success: true, data: {} };
    const known = new Set(['name', 'language', 'currencyCode', 'fiscalYearStart']);
    const topLevel: Record<string, unknown> = {};
    const extra: Record<string, string> = {};
    for (const [k, v] of Object.entries(rest)) {
      if (known.has(k)) topLevel[k] = v; else extra[k] = String(v ?? '');
    }
    let prevExtra: Record<string, string> = {};
    try { prevExtra = company.settings ? JSON.parse(company.settings) : {}; } catch { prevExtra = {}; }
    await this.prisma.company.update({
      where: { id: company.id },
      data: { ...topLevel, settings: JSON.stringify({ ...prevExtra, ...extra }) },
    });
    return this.getCompanySettings(company.id);
  }

  async bulkUpdateCompanySettings(companyId: string, values: Record<string, string>) {
    return this.updateCompanySettings({ companyId, ...values });
  }

  // ── Merge sources ──────────────────────────────────────────────────────────

  async getMergeSources() {
    const rules = await this.prisma.bankMatchingRule.findMany({ orderBy: { priority: 'asc' } });
    return { success: true, data: rules };
  }

  async getMergeSourcesForCompany(companyId: string) {
    const [rules, settingValues] = await Promise.all([
      this.prisma.bankMatchingRule.findMany({ where: { companyId }, orderBy: { priority: 'asc' } }),
      this.prisma.settingValue.findMany({ where: { companyId }, orderBy: { key: 'asc' } }),
    ]);
    const data: Record<string, { value: string; source: string; conflicts: string[] }> = {};
    for (const r of rules) data[r.id] = { value: JSON.stringify(r), source: 'bankMatchingRule', conflicts: [] };
    for (const sv of settingValues) data[sv.key] = { value: sv.value, source: 'settingValue', conflicts: [] };
    return { success: true, data };
  }

  // ── Advanced access overrides ──────────────────────────────────────────────

  async getAdvancedAccess(companyId?: string): Promise<{ success: true; data: unknown[] }> {
    const row = await this.prisma.settingValue.findFirst({ where: { key: 'advanced_access_overrides', companyId: companyId ?? null } });
    let overrides: unknown[] = [];
    try { overrides = row?.value ? JSON.parse(row.value) : []; } catch { overrides = []; }
    return { success: true, data: overrides };
  }

  async saveAdvancedAccess(overrides: unknown[], companyId?: string): Promise<{ success: true; data: unknown[] }> {
    const key   = 'advanced_access_overrides';
    const value = JSON.stringify(overrides);
    const existing = await this.prisma.settingValue.findFirst({ where: { key, companyId: companyId ?? null } });
    if (existing) {
      await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value } });
    } else {
      await this.prisma.settingValue.create({ data: { key, value, companyId: companyId ?? null, scope: 'security' } });
    }
    return { success: true, data: overrides };
  }

  // ── IFRS settings ──────────────────────────────────────────────────────────

  async getIfrsSettings(companyId?: string): Promise<{ success: true; data: unknown }> {
    const cid = companyId ?? await this.resolveDefaultCompanyId();
    const company = cid ? await this.prisma.company.findUnique({ where: { id: cid }, select: { ifrsConfig: true } }) : null;
    let config: Record<string, unknown> = {};
    try { config = company?.ifrsConfig ? JSON.parse(company.ifrsConfig) : {}; } catch { config = {}; }
    const standards = cid ? await this.prisma.ifrsstandard.findMany({ where: { companyId: cid }, orderBy: [{ type: 'asc' }, { code: 'asc' }] }).catch(() => []) : [];
    return { success: true, data: { config, standards } };
  }

  async getIfrsDashboard(companyId?: string): Promise<{ success: true; data: unknown }> {
    const cid = companyId ?? await this.resolveDefaultCompanyId();
    const standards = cid ? await this.prisma.ifrsstandard.findMany({ where: { companyId: cid }, select: { id: true, code: true, type: true, isActive: true } }).catch(() => []) : [];
    const total  = standards.length;
    const active = standards.filter((s: any) => s.isActive).length;
    return {
      success: true,
      data: { score: total > 0 ? Math.round((active / total) * 100) : 0, total, active, pending: total - active,
              byType: standards.reduce((acc: Record<string, number>, s: any) => { acc[s.type] = (acc[s.type] ?? 0) + 1; return acc; }, {}) },
    };
  }

  async getIfrs18Tasks(companyId?: string): Promise<{ success: true; data: { completedIds: string[] } }> {
    const cid = companyId ?? await this.resolveDefaultCompanyId();
    const row = cid ? await this.prisma.settingValue.findFirst({ where: { key: 'ifrs18_completed_tasks', companyId: cid } }) : null;
    let completedIds: string[] = [];
    try { completedIds = row?.value ? JSON.parse(row.value) : []; } catch { completedIds = []; }
    return { success: true, data: { completedIds } };
  }

  async saveIfrs18Tasks(companyId: string, completedIds: string[]): Promise<{ success: true }> {
    const value    = JSON.stringify(completedIds);
    const existing = await this.prisma.settingValue.findFirst({ where: { key: 'ifrs18_completed_tasks', companyId } });
    if (existing) {
      await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value } });
    } else {
      await this.prisma.settingValue.create({ data: { key: 'ifrs18_completed_tasks', value, companyId, scope: 'ifrs' } });
    }
    return { success: true };
  }

  // ── Module enable / disable (deprecated — prefer ModuleActivationService) ──

  /** @deprecated Use ModuleActivationService.activateModule via POST /api/system/modules/toggle. */
  async enableModule(companyId: string, moduleKey: string, defaults?: Record<string, string>) {
    const existing     = await this.prisma.companyModule.findFirst({ where: { companyId, moduleKey } });
    const settingsJson = defaults ? JSON.stringify(defaults) : undefined;
    if (existing) {
      return { success: true, data: await this.prisma.companyModule.update({
        where: { id: existing.id },
        data: { isEnabled: true, activatedAt: new Date(), ...(settingsJson ? { settings: settingsJson } : {}) },
      })};
    }
    return { success: true, data: await this.prisma.companyModule.create({
      data: { companyId, moduleKey, isEnabled: true, activatedAt: new Date(), ...(settingsJson ? { settings: settingsJson } : {}) },
    })};
  }

  /** @deprecated Use ModuleActivationService.deactivateModule via POST /api/system/modules/toggle. */
  async disableModule(companyId: string, moduleKey: string) {
    const existing = await this.prisma.companyModule.findFirst({ where: { companyId, moduleKey } });
    if (!existing) return { success: true, data: null };
    return { success: true, data: await this.prisma.companyModule.update({ where: { id: existing.id }, data: { isEnabled: false, activatedAt: null } }) };
  }

  async checkModule(companyId: string, moduleKey: string) {
    const row = await this.prisma.companyModule.findFirst({ where: { companyId, moduleKey } });
    return { success: true, data: { enabled: row?.isEnabled ?? false } };
  }

  // ── Delegation shims — keep SettingsController unchanged ──────────────────
  // The controller calls settingsService.X; these shims route to the sub-service.

  getEmailSettings()                              { return this.smtp.getEmailSettings(); }
  saveEmailSettings(body: Record<string, unknown>){ return this.smtp.saveEmailSettings(body); }
  testEmailSettings(body?: Record<string, unknown>){ return this.smtp.testEmailSettings(body); }

  getSecurityPolicy(companyId?: string)           { return this.securityPolicy.getSecurityPolicy(companyId); }
  saveSecurityPolicy(body: SaveSecurityPolicyDto, actor?: { userId?: string; role?: string }) {
    return this.securityPolicy.saveSecurityPolicy(body, actor);
  }
  testSecurityPolicy(body: TestSecurityPolicyDto) { return this.securityPolicy.testSecurityPolicy(body); }
  getSecurityPolicyHistory(companyId?: string, limit?: number) {
    return this.securityPolicy.getSecurityPolicyHistory(companyId, limit);
  }
  getAllSecurityPolicies()                         { return this.securityPolicy.getAllSecurityPolicies(); }
  resetSecurityPolicy(companyId?: string, actor?: { userId?: string; role?: string }) {
    return this.securityPolicy.resetSecurityPolicy(companyId, actor);
  }

  getAuditLogs(params: { companyId?: string; search?: string; page: number; limit: number }) {
    return this.admin.getAuditLogs(params);
  }
  adminListUsers(params: { page: number; limit: number; search?: string }) {
    return this.admin.adminListUsers(params);
  }
  adminInviteUser(body: Record<string, unknown>)  { return this.admin.adminInviteUser(body); }
  adminUpdateUser(id: string, body: Record<string, unknown>) { return this.admin.adminUpdateUser(id, body); }
  adminRemoveUser(id: string)                      { return this.admin.adminRemoveUser(id); }
  getSystemInfo()                                  { return this.admin.getSystemInfo(); }
  setMaintenanceMode(enabled: boolean)             { return this.admin.setMaintenanceMode(enabled); }
  getCentralControlPanel()                         { return this.admin.getCentralControlPanel(); }
  getCentralControlPanelForCompany(id: string)     { return this.admin.getCentralControlPanelForCompany(id); }
  updateCentralControlPanelSection(id: string, section: string, data: Record<string, unknown>) {
    return this.admin.updateCentralControlPanelSection(id, section, data);
  }
  migrateLegacySettings(id: string)               { return this.admin.migrateLegacySettings(id); }
  getUnifiedControlNode(query: Record<string, string>) { return this.admin.getUnifiedControlNode(query); }

  listCatalogCategories()                          { return this.catalog.listCatalogCategories(); }
  getCatalogCategory(key: string)                  { return this.catalog.getCatalogCategory(key); }
  createCatalogCategory(dto: { key: string; name: string; description?: string; icon?: string }) {
    return this.catalog.createCatalogCategory(dto);
  }
  updateCatalogCategory(key: string, dto: Record<string, unknown>) { return this.catalog.updateCatalogCategory(key, dto); }
  deleteCatalogCategory(key: string)               { return this.catalog.deleteCatalogCategory(key); }
  listCatalogGroups(categoryKey?: string)          { return this.catalog.listCatalogGroups(categoryKey); }
  createCatalogGroup(dto: { categoryId: string; key: string; name: string; description?: string }) {
    return this.catalog.createCatalogGroup(dto);
  }
  updateCatalogGroup(id: string, dto: Record<string, unknown>) { return this.catalog.updateCatalogGroup(id, dto); }
  deleteCatalogGroup(id: string)                   { return this.catalog.deleteCatalogGroup(id); }
  listCatalogDefinitions(module?: string, categoryKey?: string) {
    return this.catalog.listCatalogDefinitions(module, categoryKey);
  }
  createCatalogDefinition(dto: Record<string, unknown>) { return this.catalog.createCatalogDefinition(dto); }
  updateCatalogDefinition(id: string, dto: Record<string, unknown>) { return this.catalog.updateCatalogDefinition(id, dto); }
  deleteCatalogDefinition(id: string)              { return this.catalog.deleteCatalogDefinition(id); }
  deleteCatalogDefinitionByKey(key: string)        { return this.catalog.deleteCatalogDefinitionByKey(key); }
  getCatalogSetting(key: string, companyId?: string) { return this.catalog.getCatalogSetting(key, companyId); }
  getCatalogOptions(key: string)                   { return this.catalog.getCatalogOptions(key); }
  getCatalogValues(companyId?: string)             { return this.catalog.getCatalogValues(companyId); }
  getCatalogValue(key: string, companyId?: string) { return this.catalog.getCatalogValue(key, companyId); }
  upsertCatalogValue(key: string, value: string, companyId?: string) {
    return this.catalog.upsertCatalogValue(key, value, companyId);
  }
  bulkUpdateCatalogValues(values: Record<string, string>, companyId?: string) {
    return this.catalog.bulkUpdateCatalogValues(values, companyId);
  }
  resetCatalogValues(companyId?: string)           { return this.catalog.resetCatalogValues(companyId); }

  // ── Private ────────────────────────────────────────────────────────────────

  private async resolveDefaultCompanyId(): Promise<string | null> {
    const c = await (this.prisma as any).company.findFirst({ orderBy: { createdAt: 'desc' as const }, select: { id: true } });
    return c?.id ?? null;
  }
}
