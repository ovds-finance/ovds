import { Injectable, NotFoundException } from '@nestjs/common';
import {
  classifyAabeTier,
  type AabeClassificationInput,
  type AabeClassificationResult,
  type AabeLicenseRecord,
  type AabeLicenseCategory,
  type AabeRenewalChecklist,
  aabeLicenseRenewalReady,
  generateIfrsGapAnalysis,
  getApplicableStandards,
  getSmeSimplifications,
  type IfrsGapAnalysis,
  type GapStatus,
} from '@ovds/shared';

import { PrismaService } from '../common/prisma.service';

const LICENSE_KEY = (companyId: string) => `aabe_license_${companyId}`;
const CLASSIFICATION_KEY = (companyId: string) => `aabe_classification_${companyId}`;
const GAP_STATUSES_KEY   = (companyId: string) => `aabe_gap_statuses_${companyId}`;

/**
 * AABE entity classification and practitioner licensing service.
 *
 * Directive No. 804/2013  — entity tiers, filing deadlines, penalties.
 * Directive No. 1096/2025 — practitioner license categories and renewal.
 *
 * Classification inputs + results are persisted in the company's `ifrsConfig`
 * JSON blob (no new Prisma migration required). License records are stored in
 * `SettingValue` rows keyed by `aabe_license_<companyId>`.
 */
@Injectable()
export class AabeService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Entity tier classification ─────────────────────────────────────────────

  /**
   * Classify the entity's AABE reporting tier and persist the result
   * into the company's `ifrsConfig` blob.
   */
  async classifyTier(
    companyId: string,
    input: AabeClassificationInput,
  ): Promise<AabeClassificationResult> {
    const company = await this.prisma.company.findUnique({ where: { id: companyId }, select: { id: true, ifrsConfig: true } });
    if (!company) throw new NotFoundException('Company not found');

    const result = classifyAabeTier(input);

    // Merge classification into the ifrsConfig JSON blob
    let config: Record<string, unknown> = {};
    try { config = company.ifrsConfig ? JSON.parse(company.ifrsConfig) : {}; } catch { config = {}; }
    config.aabeTier = result.tier;
    config.aabeTierLabel = result.tierLabel;
    config.aabeTierClassifiedAt = new Date().toISOString();
    config.aabeClassificationInput = input;
    config.aabeClassificationResult = result;

    await (this.prisma as any).company.update({
      where: { id: companyId },
      data: { ifrsConfig: JSON.stringify(config) },
    });

    // Also upsert a SettingValue row so it's queryable without JSON parsing
    await this.upsertSetting(CLASSIFICATION_KEY(companyId), JSON.stringify({ input, result }), companyId);

    return result;
  }

  /**
   * Return the last-persisted classification result without re-computing.
   * Returns null if the company has never been classified.
   */
  async getClassification(companyId: string): Promise<{
    input: AabeClassificationInput;
    result: AabeClassificationResult;
    classifiedAt: string;
  } | null> {
    const row = await this.prisma.settingValue.findFirst({
      where: { key: CLASSIFICATION_KEY(companyId), companyId },
    });
    if (!row?.value) return null;
    try {
      const { input, result } = JSON.parse(row.value) as { input: AabeClassificationInput; result: AabeClassificationResult };
      // Pull the timestamp from the company's ifrsConfig
      const company = await this.prisma.company.findUnique({ where: { id: companyId }, select: { ifrsConfig: true } });
      let config: Record<string, unknown> = {};
      try { config = company?.ifrsConfig ? JSON.parse(company.ifrsConfig) : {}; } catch { config = {}; }
      return { input, result, classifiedAt: (config.aabeTierClassifiedAt as string) ?? row.updatedAt?.toISOString() ?? new Date().toISOString() };
    } catch {
      return null;
    }
  }

  /**
   * Quick tier lookup — returns the tier string from ifrsConfig without
   * re-fetching the full classification record.
   */
  async getTier(companyId: string): Promise<string | null> {
    const company = await this.prisma.company.findUnique({ where: { id: companyId }, select: { ifrsConfig: true } });
    if (!company) return null;
    try {
      const config = company.ifrsConfig ? JSON.parse(company.ifrsConfig) : {};
      return (config.aabeTier as string) ?? null;
    } catch {
      return null;
    }
  }

  // ── IFRS readiness dashboard (enhanced with real tier) ────────────────────

  async getIfrsReadinessDashboard(companyId: string): Promise<{
    score: number;
    grade: string;
    tier: string;
    tierLabel: string;
    applicableStandard: string;
    requiredStandardCodes: string[];
    activeStandards: number;
    totalRequired: number;
    checks: Array<{ id: string; label: string; status: 'ok' | 'warn' | 'pending'; detail: string }>;
    classifiedAt?: string;
  }> {
    const [company, standards, classificationRow] = await Promise.all([
      this.prisma.company.findUnique({ where: { id: companyId }, select: { ifrsConfig: true } }),
      this.prisma.ifrsstandard.findMany({ where: { companyId }, select: { code: true, type: true, isActive: true } }).catch(() => [] as any[]),
      this.getClassification(companyId),
    ]);

    // Parse stored tier
    let config: Record<string, unknown> = {};
    try { config = company?.ifrsConfig ? JSON.parse(company.ifrsConfig) : {}; } catch { config = {}; }

    const tier     = (config.aabeTier as string) ?? 'TIER_2';
    const tierLabel = (config.aabeTierLabel as string) ?? 'Tier 2 — SME (IFRS for SMEs)';
    const applicableStandard = classificationRow?.result.applicableStandard ?? 'IFRS for SMEs (35-Section Standard)';
    const required = classificationRow?.result.requiredStandardCodes ?? ['IAS1_PRESENTATION', 'IFRS15_REVENUE', 'IAS7_STATEMENT_CASHFLOWS'];

    const activeCodes = new Set(standards.filter((s: any) => s.isActive).map((s: any) => s.type as string));
    const activeCount = required.filter(c => activeCodes.has(c)).length;
    const totalRequired = required.length;
    const score = totalRequired > 0 ? Math.round((activeCount / totalRequired) * 100) : 0;
    const grade = score >= 90 ? 'A' : score >= 70 ? 'B' : score >= 50 ? 'C' : 'D';

    const checks: Array<{ id: string; label: string; status: 'ok' | 'warn' | 'pending'; detail: string }> = required.map(code => ({
      id:     code,
      label:  code.replace(/_/g, ' '),
      status: activeCodes.has(code) ? 'ok' as const : 'pending' as const,
      detail: activeCodes.has(code)
        ? `${code} is active`
        : `${code} has not been activated for this company`,
    }));

    // Add a tier-classification check
    if (!classificationRow) {
      checks.push({
        id:     'AABE_CLASSIFICATION',
        label:  'AABE Entity Tier Classification',
        status: 'warn',
        detail: 'No classification on file — run POST /settings/aabe/classify to set the entity tier.',
      });
    } else {
      checks.push({
        id:     'AABE_CLASSIFICATION',
        label:  'AABE Entity Tier Classification',
        status: 'ok',
        detail: `Classified as ${tierLabel} on ${new Date(classificationRow.classifiedAt).toLocaleDateString()}`,
      });
    }

    return {
      score,
      grade,
      tier,
      tierLabel,
      applicableStandard,
      requiredStandardCodes: required,
      activeStandards: activeCount,
      totalRequired,
      checks,
      classifiedAt: classificationRow?.classifiedAt,
    };
  }

  // ── Practitioner licensing ─────────────────────────────────────────────────

  async getLicenses(companyId: string): Promise<AabeLicenseRecord[]> {
    const row = await this.prisma.settingValue.findFirst({ where: { key: LICENSE_KEY(companyId), companyId } });
    if (!row?.value) return [];
    try { return JSON.parse(row.value) as AabeLicenseRecord[]; } catch { return []; }
  }

  async upsertLicense(
    companyId: string,
    dto: Omit<AabeLicenseRecord, 'id' | 'companyId' | 'createdAt' | 'updatedAt'> & { id?: string },
  ): Promise<AabeLicenseRecord> {
    const existing = await this.getLicenses(companyId);
    const now = new Date().toISOString();

    let record: AabeLicenseRecord;
    if (dto.id) {
      const idx = existing.findIndex(r => r.id === dto.id);
      if (idx >= 0) {
        record = { ...existing[idx], ...dto, companyId, updatedAt: now } as AabeLicenseRecord;
        existing[idx] = record;
      } else {
        record = { ...dto, id: dto.id, companyId, createdAt: now, updatedAt: now } as AabeLicenseRecord;
        existing.push(record);
      }
    } else {
      record = { ...dto, id: `lic_${Date.now()}`, companyId, createdAt: now, updatedAt: now } as AabeLicenseRecord;
      existing.push(record);
    }

    await this.upsertSetting(LICENSE_KEY(companyId), JSON.stringify(existing), companyId);
    return record;
  }

  async deleteLicense(companyId: string, licenseId: string): Promise<{ success: true }> {
    const existing = await this.getLicenses(companyId);
    const filtered = existing.filter(r => r.id !== licenseId);
    await this.upsertSetting(LICENSE_KEY(companyId), JSON.stringify(filtered), companyId);
    return { success: true };
  }

  async checkRenewalReadiness(
    companyId: string,
    licenseId: string,
    checklist: AabeRenewalChecklist,
  ): Promise<{ ready: boolean; failedItems: string[]; licenseId: string }> {
    const licenses = await this.getLicenses(companyId);
    if (!licenses.find(l => l.id === licenseId)) {
      throw new NotFoundException(`License ${licenseId} not found for company ${companyId}`);
    }
    const failedItems = (Object.keys(checklist) as Array<keyof AabeRenewalChecklist>)
      .filter(k => !checklist[k])
      .map(k => k.replace(/([A-Z])/g, ' $1').trim());
    return { ready: aabeLicenseRenewalReady(checklist), failedItems, licenseId };
  }

  async getLicensesByCategory(companyId: string, category: AabeLicenseCategory): Promise<AabeLicenseRecord[]> {
    const all = await this.getLicenses(companyId);
    return all.filter(l => l.category === category);
  }

  // ── IFRS gap analysis ─────────────────────────────────────────────────────

  /**
   * Generate (or regenerate) the IFRS gap analysis for a company based on
   * its current AABE tier. Any previously-saved item statuses are preserved.
   */
  async getGapAnalysis(companyId: string): Promise<IfrsGapAnalysis> {
    const tier = (await this.getTier(companyId)) ?? 'TIER_2';
    const statusRow = await this.prisma.settingValue.findFirst({
      where: { key: GAP_STATUSES_KEY(companyId), companyId },
    });
    let existingStatuses: Record<string, GapStatus> = {};
    try { existingStatuses = statusRow?.value ? JSON.parse(statusRow.value) : {}; } catch { existingStatuses = {}; }

    return generateIfrsGapAnalysis(companyId, tier as any, existingStatuses);
  }

  /**
   * Update the status of one gap item (NOT_STARTED → IN_PROGRESS → COMPLETE).
   */
  async updateGapItemStatus(
    companyId: string,
    itemId: string,
    status: GapStatus,
  ): Promise<IfrsGapAnalysis> {
    const statusRow = await this.prisma.settingValue.findFirst({
      where: { key: GAP_STATUSES_KEY(companyId), companyId },
    });
    let statuses: Record<string, GapStatus> = {};
    try { statuses = statusRow?.value ? JSON.parse(statusRow.value) : {}; } catch { statuses = {}; }
    statuses[itemId] = status;
    await this.upsertSetting(GAP_STATUSES_KEY(companyId), JSON.stringify(statuses), companyId);
    return this.getGapAnalysis(companyId);
  }

  /** Return the applicable IFRS standards for the company's current tier. */
  async getApplicableStandards(companyId: string) {
    const tier = (await this.getTier(companyId)) ?? 'TIER_2';
    return getApplicableStandards(tier as any);
  }

  /** Return SME simplification rules (always relevant for Tier 2 entities). */
  getSmeSimplifications() {
    return getSmeSimplifications();
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  private async upsertSetting(key: string, value: string, companyId: string) {
    const existing = await this.prisma.settingValue.findFirst({ where: { key, companyId } });
    if (existing) {
      await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value } });
    } else {
      await this.prisma.settingValue.create({ data: { key, value, companyId, scope: 'aabe' } });
    }
  }
}
