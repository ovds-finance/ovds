import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../common/prisma.service';

/**
 * Manages the settings catalog: categories, groups, definitions, and values.
 * Split from SettingsService to keep that class under 300 lines.
 */
@Injectable()
export class SettingsCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Categories ─────────────────────────────────────────────────────────────

  async listCatalogCategories() {
    const rows = await this.prisma.settingCategory.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { groups: { orderBy: { sortOrder: 'asc' } } },
    });
    return { success: true, data: rows };
  }

  async getCatalogCategory(key: string) {
    const row = await this.prisma.settingCategory.findUnique({ where: { key }, include: { groups: true } });
    if (!row) throw new NotFoundException(`Category '${key}' not found`);
    return { success: true, data: row };
  }

  async createCatalogCategory(dto: { key: string; name: string; description?: string; icon?: string }) {
    const row = await this.prisma.settingCategory.create({ data: dto });
    return { success: true, data: row };
  }

  async updateCatalogCategory(key: string, dto: Record<string, unknown>) {
    const existing = await this.prisma.settingCategory.findUnique({ where: { key } });
    if (!existing) throw new NotFoundException(`Category '${key}' not found`);
    const row = await this.prisma.settingCategory.update({ where: { key }, data: dto as any });
    return { success: true, data: row };
  }

  async deleteCatalogCategory(key: string): Promise<{ success: true }> {
    await this.prisma.settingCategory.deleteMany({ where: { key } });
    return { success: true };
  }

  // ── Groups ─────────────────────────────────────────────────────────────────

  async listCatalogGroups(categoryKey?: string) {
    let where: Record<string, unknown> = {};
    if (categoryKey) {
      const cat = await this.prisma.settingCategory.findUnique({ where: { key: categoryKey }, select: { id: true } });
      if (cat) where = { categoryId: cat.id };
    }
    const rows = await this.prisma.settingGroup.findMany({ where, orderBy: { sortOrder: 'asc' } });
    return { success: true, data: rows };
  }

  async createCatalogGroup(dto: { categoryId: string; key: string; name: string; description?: string }) {
    const row = await this.prisma.settingGroup.create({ data: dto });
    return { success: true, data: row };
  }

  async updateCatalogGroup(id: string, dto: Record<string, unknown>) {
    const row = await this.prisma.settingGroup.update({ where: { id }, data: dto as any });
    return { success: true, data: row };
  }

  async deleteCatalogGroup(id: string): Promise<{ success: true }> {
    await this.prisma.settingGroup.delete({ where: { id } });
    return { success: true };
  }

  // ── Definitions ────────────────────────────────────────────────────────────

  async listCatalogDefinitions(module?: string, categoryKey?: string) {
    const where: Record<string, unknown> = {};
    if (module) where['module'] = module;
    if (categoryKey) {
      const cat = await this.prisma.settingCategory.findUnique({ where: { key: categoryKey }, select: { id: true } });
      if (cat) where['categoryId'] = cat.id;
    }
    const rows = await this.prisma.setting.findMany({ where, orderBy: { sortOrder: 'asc' } });
    return { success: true, data: rows };
  }

  async createCatalogDefinition(dto: Record<string, unknown>) {
    const row = await this.prisma.setting.create({ data: dto as any });
    return { success: true, data: row };
  }

  async updateCatalogDefinition(id: string, dto: Record<string, unknown>) {
    const row = await this.prisma.setting.update({ where: { id }, data: dto as any });
    return { success: true, data: row };
  }

  async deleteCatalogDefinition(id: string): Promise<{ success: true }> {
    await this.prisma.setting.delete({ where: { id } });
    return { success: true };
  }

  async deleteCatalogDefinitionByKey(key: string): Promise<{ success: true }> {
    await this.prisma.setting.deleteMany({ where: { key } });
    return { success: true };
  }

  async getCatalogSetting(key: string, companyId?: string) {
    const definition = await this.prisma.setting.findUnique({ where: { key } });
    const value = await this.prisma.settingValue.findFirst({ where: { key, companyId: companyId ?? null } });
    return { success: true, data: { ...definition, currentValue: value?.value ?? definition?.value ?? null } };
  }

  async getCatalogOptions(key: string) {
    const definition = await this.prisma.setting.findUnique({ where: { key }, select: { options: true } });
    let options: unknown[] = [];
    try { options = definition?.options ? JSON.parse(definition.options) : []; } catch { options = []; }
    return { success: true, data: options };
  }

  // ── Values ─────────────────────────────────────────────────────────────────

  async getCatalogValues(companyId?: string) {
    const rows = await this.prisma.settingValue.findMany({
      where: { companyId: companyId ?? null },
      orderBy: { key: 'asc' },
    });
    const data: Record<string, { value: string; type?: string | null }> = {};
    for (const r of rows) data[r.key] = { value: r.value, type: r.type };
    return { success: true, data };
  }

  async getCatalogValue(key: string, companyId?: string) {
    const row = await this.prisma.settingValue.findFirst({ where: { key, companyId: companyId ?? null } });
    return { success: true, data: row ? { key: row.key, value: row.value } : null };
  }

  async upsertCatalogValue(key: string, value: string, companyId?: string) {
    const existing = await this.prisma.settingValue.findFirst({ where: { key, companyId: companyId ?? null } });
    if (existing) {
      await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value } });
    } else {
      await this.prisma.settingValue.create({ data: { key, value, companyId: companyId ?? null, scope: 'catalog' } });
    }
    return { success: true, data: { key, value } };
  }

  async bulkUpdateCatalogValues(values: Record<string, string>, companyId?: string) {
    let updated = 0;
    for (const [key, value] of Object.entries(values)) {
      await this.upsertCatalogValue(key, value, companyId);
      updated++;
    }
    return { success: true, data: { updated } };
  }

  async resetCatalogValues(companyId?: string) {
    if (companyId) {
      await this.prisma.settingValue.deleteMany({ where: { companyId } });
    }
    const globalRows = await this.prisma.settingValue.findMany({ where: { companyId: null }, orderBy: { key: 'asc' } });
    const data: Record<string, string> = {};
    for (const r of globalRows) data[r.key] = r.value;
    return { success: true, data };
  }
}
