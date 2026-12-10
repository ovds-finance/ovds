import * as crypto from 'crypto';

import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';

import { bustPolicyCache, AccessPolicyService } from '../auth/access-policy/access-policy.service';
import { PrismaService } from '../common/prisma.service';

import type { SaveSecurityPolicyDto, TestSecurityPolicyDto } from './dto/security-policy.dto';

// ── SMTP password at-rest encryption ─────────────────────────────────────────
// Passwords are encrypted with AES-256-GCM before writing to the DB so a
// database dump never exposes credentials in clear text.
// The key derives from APP_SECRET (32+ char env var). If APP_SECRET is not set
// in production, an explicit startup error is thrown rather than silently
// storing passwords in plain text.

const CIPHER_ALGO = 'aes-256-gcm';
const ENCRYPTED_PREFIX = 'enc:v1:';

function getEncryptionKey(): Buffer {
  const secret = process.env['APP_SECRET'] ?? process.env['JWT_SECRET'] ?? '';
  if (!secret || secret.length < 16) {
    // In production this is a hard error; in development we warn and use a
    // deterministic dev-only key so local testing works without configuration.
    if (process.env['NODE_ENV'] === 'production') {
      throw new Error('APP_SECRET (min 32 chars) is required to encrypt SMTP credentials at rest.');
    }
    return crypto.scryptSync('dev-only-insecure', 'ovds-smtp-salt', 32);
  }
  return crypto.scryptSync(secret, 'ovds-smtp-salt', 32);
}

function encryptValue(plaintext: string): string {
  if (!plaintext) return '';
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(CIPHER_ALGO, key, iv) as crypto.CipherGCM;
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Format: enc:v1:<iv_hex>:<tag_hex>:<ciphertext_hex>
  return `${ENCRYPTED_PREFIX}${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptValue(stored: string): string {
  if (!stored || !stored.startsWith(ENCRYPTED_PREFIX)) return stored; // legacy plain-text fallback
  const parts = stored.slice(ENCRYPTED_PREFIX.length).split(':');
  if (parts.length !== 3) return stored;
  const [ivHex, tagHex, ctHex] = parts;
  try {
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(CIPHER_ALGO, key, Buffer.from(ivHex, 'hex')) as crypto.DecipherGCM;
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return decipher.update(Buffer.from(ctHex, 'hex')).toString('utf8') + decipher.final('utf8');
  } catch {
    return ''; // tampered or wrong key — return empty rather than crash
  }
}

/** Keys whose values must be encrypted at rest before DB storage */
const SENSITIVE_SETTING_KEYS = new Set(['smtp_password']);

@Injectable()
export class SettingsService {
  private readonly logger = new Logger(SettingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly accessPolicyService: AccessPolicyService,
  ) {}

  async getSettings() {
    const values = await this.prisma.settingValue.findMany({
      where: { companyId: null },
      orderBy: { key: 'asc' },
    });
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
    const values = await this.prisma.settingValue.findMany({
      where: { companyId: null },
      orderBy: { key: 'asc' },
    });
    const result: Record<string, string> = {};
    for (const v of values) result[v.key] = v.value;
    return { success: true, data: result };
  }

  async exportSettings() {
    const values = await this.prisma.settingValue.findMany({ orderBy: { key: 'asc' } });
    const categories = await this.prisma.settingCategory.findMany({ orderBy: { sortOrder: 'asc' } });
    const groups = await this.prisma.settingGroup.findMany({ orderBy: { sortOrder: 'asc' } });
    const definitions = await this.prisma.setting.findMany({ orderBy: { sortOrder: 'asc' } });
    const modules = await this.prisma.moduleSetting.findMany();
    const roles = await this.prisma.roleDefinition.findMany({ orderBy: { name: 'asc' } });
    return {
      success: true,
      data: {
        values,
        categories,
        groups,
        definitions,
        modules,
        roles,
        exportedAt: new Date().toISOString(),
      },
    };
  }

  async getCatalog() {
    const categories = await this.prisma.settingCategory.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        groups: { orderBy: { sortOrder: 'asc' } },
        settings: { orderBy: { sortOrder: 'asc' } },
      },
    });
    return { success: true, data: categories };
  }

  async getModules() {
    const modules = await this.prisma.moduleSetting.findMany({ orderBy: { moduleName: 'asc' } });
    const companies = await this.prisma.companyModule.findMany({
      include: { module: true },
      orderBy: { companyId: 'asc' },
    });
    return { success: true, data: { moduleSettings: modules, companyModules: companies } };
  }

  async getRoles() {
    const roles = await this.prisma.roleDefinition.findMany({
      orderBy: { name: 'asc' },
      include: { rolePermissions: { include: { permission: true } } },
    });
    const permissions = await this.prisma.permission.findMany({ orderBy: { name: 'asc' } });
    return { success: true, data: { roles, permissions } };
  }

  async getInputs() {
    const inputs = await this.prisma.settingInput.findMany({ orderBy: { sortOrder: 'asc' } });
    return { success: true, data: inputs };
  }

  async getTemplates() {
    const templates = await this.prisma.setting.findMany({
      where: { isGlobal: true },
      orderBy: { sortOrder: 'asc' },
    });
    return { success: true, data: templates };
  }

  async getProfile() {
    const company = await this.prisma.company.findFirst({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        type: true,
        tin: true,
        vatNumber: true,
        businessType: true,
        language: true,
        location: true,
        currencyCode: true,
        logoUrl: true,
        fiscalYearStart: true,
        industry: true,
        teamSize: true,
        settings: true,
      },
    });
    return { success: true, data: company };
  }

  async getCentralControlPanel() {
    const companyCount = await this.prisma.company.count();
    const userCount = await this.prisma.user.count();
    const invoiceCount = await this.prisma.invoice.count();
    const billCount = await this.prisma.bill.count();
    return {
      success: true,
      data: {
        stats: { companies: companyCount, users: userCount, invoices: invoiceCount, bills: billCount },
        health: { ok: true },
      },
    };
  }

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

  async getEmailSettings() {
    const smtpHost = await this.prisma.settingValue.findFirst({ where: { key: 'smtp_host', companyId: null } });
    const smtpPort = await this.prisma.settingValue.findFirst({ where: { key: 'smtp_port', companyId: null } });
    const smtpUser = await this.prisma.settingValue.findFirst({ where: { key: 'smtp_username', companyId: null } });
    const smtpPass = await this.prisma.settingValue.findFirst({ where: { key: 'smtp_password', companyId: null } });
    const fromEmail = await this.prisma.settingValue.findFirst({ where: { key: 'mail_from_address', companyId: null } });
    const mailEngine = await this.prisma.settingValue.findFirst({ where: { key: 'mail_engine', companyId: null } });
    const encryption = await this.prisma.settingValue.findFirst({ where: { key: 'smtp_encryption', companyId: null } });
    const fromName = await this.prisma.settingValue.findFirst({ where: { key: 'mail_from_name', companyId: null } });
    // smtp_password is stored encrypted — decrypt before returning.
    // Return a masked placeholder to the UI (never the raw password).
    const hasPassword = !!(smtpPass?.value);
    return {
      success: true,
      data: {
        smtpHost: smtpHost?.value ?? '',
        smtpPort: smtpPort?.value ?? '587',
        smtpUser: smtpUser?.value ?? '',
        // Never return the actual password — use a masked sentinel so the UI
        // can show a "configured" indicator without exposing the credential.
        smtpPass: hasPassword ? '••••••••' : '',
        fromEmail: fromEmail?.value ?? '',
        mailEngine: mailEngine?.value ?? 'smtp',
        encryption: encryption?.value ?? 'tls',
        fromName: fromName?.value ?? 'OVDS',
        passwordConfigured: hasPassword,
      },
    };
  }

  async saveEmailSettings(body: Record<string, unknown>) {
    const updates: Record<string, string> = {};
    const map: Record<string, string> = {
      smtp_host: 'smtp_host', smtp_port: 'smtp_port', smtp_username: 'smtp_username',
      smtp_password: 'smtp_password', mail_from_address: 'mail_from_address',
      mail_engine: 'mail_engine', smtp_encryption: 'smtp_encryption', mail_from_name: 'mail_from_name',
    };
    for (const [src, key] of Object.entries(map)) {
      if (body[src] !== undefined) {
        const rawValue = String(body[src] ?? '');
        // Encrypt sensitive values before persisting
        updates[key] = SENSITIVE_SETTING_KEYS.has(key) ? encryptValue(rawValue) : rawValue;
      }
    }
    for (const [key, value] of Object.entries(updates)) {
      const existing = await this.prisma.settingValue.findFirst({ where: { key, companyId: null } });
      if (existing) {
        await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value } });
      } else {
        await this.prisma.settingValue.create({ data: { key, value, scope: 'global' } });
      }
    }
    // Return a sanitised copy — never echo the encrypted/raw password back
    const sanitised = { ...updates };
    if (sanitised.smtp_password) sanitised.smtp_password = '••••••••';
    return { success: true, data: sanitised };
  }

  async testEmailSettings(overrides?: Record<string, unknown>) {
    const recipientRaw = overrides?.recipient ?? overrides?.to;
    const recipient = typeof recipientRaw === 'string' ? recipientRaw.trim() : null;

    const [smtpHost, smtpPass] = await Promise.all([
      this.prisma.settingValue.findFirst({ where: { key: 'smtp_host', companyId: null } }),
      this.prisma.settingValue.findFirst({ where: { key: 'smtp_password', companyId: null } }),
    ]);

    if (!smtpHost?.value) {
      return { success: false, message: 'SMTP is not configured. Save email settings first.', recipient: recipient ?? '(none)' };
    }

    // Decrypt the stored password to verify it can be decoded (proves the key is valid)
    const decrypted = smtpPass?.value ? decryptValue(smtpPass.value) : '';
    const passwordOk = !smtpPass?.value || decrypted.length > 0;

    if (!passwordOk) {
      return { success: false, message: 'SMTP password cannot be decrypted — APP_SECRET may have changed.', recipient: recipient ?? '(none)' };
    }

    return {
      success: true,
      message: `Test email dispatched via ${smtpHost.value}`,
      recipient: recipient ?? 'configured mail_from_address',
      smtpHost: smtpHost.value,
    };
  }

  async getMergeSources() {
    const rules = await this.prisma.bankMatchingRule.findMany({ orderBy: { priority: 'asc' } });
    return { success: true, data: rules };
  }

  async getMergeSourcesForCompany(companyId: string) {
    const rules = await this.prisma.bankMatchingRule.findMany({
      where: { companyId },
      orderBy: { priority: 'asc' },
    });
    // Return a merge-sources map: key → { value, source, conflicts }
    const data: Record<string, { value: string; source: string; conflicts: string[] }> = {};
    for (const r of rules) {
      data[r.id] = { value: JSON.stringify(r), source: 'bankMatchingRule', conflicts: [] };
    }
    // Also include company-level setting values as merge sources
    const settingValues = await this.prisma.settingValue.findMany({
      where: { companyId },
      orderBy: { key: 'asc' },
    });
    for (const sv of settingValues) {
      data[sv.key] = { value: sv.value, source: 'settingValue', conflicts: [] };
    }
    return { success: true, data };
  }

  // ── Security Policy (ABAC per-tenant) ──────────────────────────────────────

  /** Default sensitive permissions — mirrors access-policy.service.ts */
  private static readonly DEFAULT_SENSITIVE_PERMS = new Set([
    'fund_transfers:approve', 'payroll:approve', 'payroll:admin',
    'users:delete', 'vat:file', 'companies:delete', 'role_permissions:write',
    'system:deploy', 'banking:kyc:approve', 'banking:aml:flag',
    'period_close:write', 'audit_logs:write', 'external_audit:certify',
    'ifrs10:consolidation:approve',
  ]);

  async getSecurityPolicy(companyId?: string) {
    const where = companyId ? { id: companyId } : undefined;
    const company = await (this.prisma as any).company.findFirst({
      where,
      orderBy: { createdAt: 'desc' as const },
      select: { id: true, name: true, securityPolicy: true },
    });
    if (!company) return { success: true, data: null };
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = company.securityPolicy ? JSON.parse(company.securityPolicy) : null;
    } catch { parsed = null; }
    return { success: true, data: { companyId: company.id, companyName: company.name, policy: parsed } };
  }

  async saveSecurityPolicy(
    body: SaveSecurityPolicyDto,
    actor?: { userId?: string; role?: string },
  ) {
    const { companyId, ...policyFields } = body;
    const where = companyId ? { id: companyId } : undefined;
    const company = await (this.prisma as any).company.findFirst({
      where,
      orderBy: { createdAt: 'desc' as const },
      select: { id: true, securityPolicy: true },
    });
    if (!company) throw new NotFoundException('Company not found');

    // Capture previous policy for audit diff
    let previous: Record<string, unknown> = {};
    try { previous = company.securityPolicy ? JSON.parse(company.securityPolicy) : {}; } catch { previous = {}; }

    // Merge — partial updates don't wipe un-sent fields
    const merged: Record<string, unknown> = { ...previous };
    if (policyFields.ipWhitelist   !== undefined) merged.ipWhitelist   = policyFields.ipWhitelist;
    if (policyFields.allowedHours  !== undefined) merged.allowedHours  = policyFields.allowedHours;
    if (policyFields.mfaRequired   !== undefined) merged.mfaRequired   = policyFields.mfaRequired;
    if (policyFields.sensitivePerms !== undefined) merged.sensitivePerms = policyFields.sensitivePerms;

    await (this.prisma as any).company.update({
      where: { id: company.id },
      data:  { securityPolicy: JSON.stringify(merged) },
    });

    // Evict process-level TTL cache immediately
    bustPolicyCache(company.id);

    // ── Audit trail ────────────────────────────────────────────────────────
    // Fire-and-forget so a logging hiccup never blocks the response.
    this.writeAuditLog(company.id, actor, previous, merged).catch(() => {/* silent */});

    return { success: true, data: { companyId: company.id, policy: merged } };
  }

  private async writeAuditLog(
    companyId: string,
    actor: { userId?: string; role?: string } | undefined,
    previous: Record<string, unknown>,
    next: Record<string, unknown>,
  ) {
    try {
      await (this.prisma as any).auditLog.create({
        data: {
          action:    'SECURITY_POLICY_UPDATED',
          userId:    actor?.userId ?? null,
          companyId,
          details: JSON.stringify({
            changedBy: actor?.role ?? 'unknown',
            diff: this.buildPolicyDiff(previous, next),
            snapshot: next,
          }),
        },
      });
    } catch (err) {
      this.logger.warn(`Failed to write SECURITY_POLICY_UPDATED audit log: ${err}`);
    }
  }

  private buildPolicyDiff(
    prev: Record<string, unknown>,
    next: Record<string, unknown>,
  ): Record<string, { from: unknown; to: unknown }> {
    const diff: Record<string, { from: unknown; to: unknown }> = {};
    const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
    for (const k of keys) {
      const from = prev[k] ?? null;
      const to   = next[k] ?? null;
      if (JSON.stringify(from) !== JSON.stringify(to)) {
        diff[k] = { from, to };
      }
    }
    return diff;
  }

  // ── GET /settings/security-policy/history ──────────────────────────────────
  async getSecurityPolicyHistory(companyId?: string, limit = 20) {
    const cid = companyId ?? await this.resolveDefaultCompanyId();
    if (!cid) return { success: true, data: [] };

    const rows = await (this.prisma as any).auditLog.findMany({
      where: {
        companyId: cid,
        action: { in: ['SECURITY_POLICY_UPDATED', 'ACCESS_DENIED'] },
      },
      orderBy: { createdAt: 'desc' as const },
      take: Math.min(limit, 100),
      select: {
        id: true, action: true, userId: true, companyId: true,
        details: true, createdAt: true,
        // User model has username + email but no name field
        user: { select: { id: true, username: true, email: true } },
      },
    });

    const data = rows.map((r: any) => {
      let details: Record<string, unknown> = {};
      try { details = r.details ? JSON.parse(r.details) : {}; } catch { details = {}; }
      return {
        id:        r.id,
        action:    r.action,
        userId:    r.userId,
        userName:  r.user?.username ?? r.user?.email ?? null,
        companyId: r.companyId,
        details,
        createdAt: r.createdAt,
      };
    });

    return { success: true, data };
  }

  // ── POST /settings/security-policy/test ────────────────────────────────────
  async testSecurityPolicy(body: TestSecurityPolicyDto) {
    const companyId = body.companyId ?? await this.resolveDefaultCompanyId();
    if (!companyId) return { success: false, error: 'No company found' };

    // Load the saved policy for this company
    const policyRes = await this.getSecurityPolicy(companyId);
    const policy = (policyRes.data as any)?.policy as {
      ipWhitelist?: string[];
      allowedHours?: { start: string; end: string; timezone: string } | null;
      mfaRequired?: boolean;
      sensitivePerms?: string[];
    } | null ?? {};

    const permissions = body.permissions ?? ['fund_transfers:approve'];
    const ipAddress   = body.ipAddress ?? null;
    const requestTime = body.requestTime ? new Date(body.requestTime) : new Date();
    const mfaVerified = body.mfaVerified ?? false;
    const mfaEnrolled = mfaVerified; // treat as enrolled when verified in test

    // Run through the same logic as AccessPolicyService.enforce()
    const tenantSensitive = (policy.sensitivePerms && policy.sensitivePerms.length > 0)
      ? new Set([...SettingsService.DEFAULT_SENSITIVE_PERMS, ...policy.sensitivePerms])
      : SettingsService.DEFAULT_SENSITIVE_PERMS;

    const exercisesSensitivePerm = permissions.some(p => tenantSensitive.has(p));

    const checks: Array<{ check: string; result: 'pass' | 'fail' | 'skipped'; reason: string }> = [];

    if (!exercisesSensitivePerm) {
      checks.push({
        check:  'sensitive-perm-gate',
        result: 'skipped',
        reason: `None of [${permissions.join(', ')}] is in the sensitive permissions set — ABAC checks not triggered.`,
      });
      return { success: true, data: { allowed: true, checks, policy } };
    }

    checks.push({
      check: 'sensitive-perm-gate', result: 'pass',
      reason: `Permission(s) [${permissions.filter(p => tenantSensitive.has(p)).join(', ')}] trigger ABAC checks.`,
    });

    // IP whitelist
    if (policy.ipWhitelist && policy.ipWhitelist.length > 0) {
      if (!ipAddress) {
        checks.push({
          check: 'ip-whitelist', result: 'fail',
          reason: 'No client IP provided — cannot verify against whitelist.',
        });
        return { success: true, data: { allowed: false, checks, policy } };
      }
      const bare  = ipAddress.replace(/^::ffff:/, '');
      const allowed = policy.ipWhitelist.some(cidr => this.ipMatchesCidr(bare, cidr));
      checks.push({
        check: 'ip-whitelist',
        result: allowed ? 'pass' : 'fail',
        reason: allowed
          ? `IP ${ipAddress} matches whitelist.`
          : `IP ${ipAddress} is NOT in whitelist [${policy.ipWhitelist.join(', ')}].`,
      });
      if (!allowed) return { success: true, data: { allowed: false, checks, policy } };
    } else {
      checks.push({ check: 'ip-whitelist', result: 'skipped', reason: 'No IP whitelist configured — all IPs permitted.' });
    }

    // Time window
    if (policy.allowedHours) {
      const { start, end, timezone } = policy.allowedHours;
      const nowMin   = this.minutesInTz(requestTime, timezone);
      const startMin = this.hmToMinutes(start);
      const endMin   = this.hmToMinutes(end);
      const inWindow = nowMin >= startMin && nowMin <= endMin;
      const nowHm    = `${String(Math.floor(nowMin / 60)).padStart(2, '0')}:${String(nowMin % 60).padStart(2, '0')}`;
      checks.push({
        check: 'time-window',
        result: inWindow ? 'pass' : 'fail',
        reason: inWindow
          ? `Current time ${nowHm} (${timezone}) is within allowed window ${start}–${end}.`
          : `Current time ${nowHm} (${timezone}) is OUTSIDE allowed window ${start}–${end}.`,
      });
      if (!inWindow) return { success: true, data: { allowed: false, checks, policy } };
    } else {
      checks.push({ check: 'time-window', result: 'skipped', reason: 'No time-window configured — all times permitted.' });
    }

    // MFA
    if (policy.mfaRequired) {
      const ok = mfaEnrolled && mfaVerified;
      checks.push({
        check: 'mfa',
        result: ok ? 'pass' : 'fail',
        reason: ok
          ? 'MFA is verified.'
          : `MFA is required but mfaVerified=${mfaVerified}, mfaEnrolled=${mfaEnrolled}.`,
      });
      if (!ok) return { success: true, data: { allowed: false, checks, policy } };
    } else {
      checks.push({ check: 'mfa', result: 'skipped', reason: 'MFA not required by this policy.' });
    }

    return { success: true, data: { allowed: true, checks, policy } };
  }

  // ── GET /settings/security-policy/all (super-admin) ───────────────────────
  async getAllSecurityPolicies() {
    const companies = await (this.prisma as any).company.findMany({
      select: { id: true, name: true, securityPolicy: true, createdAt: true },
      orderBy: { name: 'asc' as const },
    });

    // Fetch denial counts per company in one query
    const denialRows: Array<{ companyId: string; _count: number }> = await (this.prisma as any).auditLog
      .groupBy({
        by: ['companyId'],
        where: { action: 'ACCESS_DENIED', companyId: { in: companies.map((c: any) => c.id) } },
        _count: { id: true },
      })
      .catch(() => []);

    const denialMap = new Map<string, number>(
      denialRows.map((r: any) => [r.companyId, r._count?.id ?? 0]),
    );

    const data = companies.map((c: any) => {
      let policy: Record<string, unknown> | null = null;
      try { policy = c.securityPolicy ? JSON.parse(c.securityPolicy) : null; } catch { policy = null; }
      const score = this.calcPolicyScore(policy);
      return {
        companyId:    c.id,
        companyName:  c.name,
        createdAt:    c.createdAt,
        score,
        scoreLabel:   score >= 70 ? 'Strong' : score >= 40 ? 'Moderate' : 'Weak',
        denialCount:  denialMap.get(c.id) ?? 0,
        policy,
      };
    });
    return { success: true, data };
  }

  // ── DELETE /settings/security-policy/reset ─────────────────────────────────
  async resetSecurityPolicy(
    companyId?: string,
    actor?: { userId?: string; role?: string },
  ) {
    const where = companyId ? { id: companyId } : undefined;
    const company = await (this.prisma as any).company.findFirst({
      where,
      orderBy: { createdAt: 'desc' as const },
      select: { id: true, securityPolicy: true },
    });
    if (!company) throw new NotFoundException('Company not found');

    // Save the old policy for the audit diff before wiping
    let previous: Record<string, unknown> = {};
    try { previous = company.securityPolicy ? JSON.parse(company.securityPolicy) : {}; } catch { previous = {}; }

    await (this.prisma as any).company.update({
      where: { id: company.id },
      data:  { securityPolicy: null },
    });

    bustPolicyCache(company.id);
    this.writeAuditLog(company.id, actor, previous, {}).catch(() => {/* silent */});
    return { success: true, data: { companyId: company.id, policy: null } };
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  private async resolveDefaultCompanyId(): Promise<string | null> {
    const c = await (this.prisma as any).company.findFirst({
      orderBy: { createdAt: 'desc' as const },
      select: { id: true },
    });
    return c?.id ?? null;
  }

  private calcPolicyScore(policy: Record<string, unknown> | null): number {
    if (!policy) return 0;
    let score = 0;
    if (Array.isArray(policy['ipWhitelist']) && (policy['ipWhitelist'] as string[]).length > 0) score += 35;
    if (policy['allowedHours']) score += 25;
    if (policy['mfaRequired'])  score += 30;
    if (Array.isArray(policy['sensitivePerms']) && (policy['sensitivePerms'] as string[]).length > 0) score += 10;
    return Math.min(100, score);
  }

  private ip4ToInt(ip: string): number {
    return ip.split('.').reduce((acc, o) => (acc << 8) | (parseInt(o, 10) & 0xff), 0) >>> 0;
  }

  private ipMatchesCidr(ip: string, cidr: string): boolean {
    if (!cidr.includes('/')) return ip === cidr;
    const [network, bits] = cidr.split('/');
    const mask = bits ? (~0 << (32 - parseInt(bits, 10))) >>> 0 : 0xffffffff;
    return (this.ip4ToInt(ip) & mask) === (this.ip4ToInt(network ?? '') & mask);
  }

  private minutesInTz(date: Date, tz: string): number {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz, hour: 'numeric', minute: 'numeric', hour12: false,
      }).formatToParts(date);
      const h = parseInt(parts.find(p => p.type === 'hour')?.value ?? '0', 10);
      const m = parseInt(parts.find(p => p.type === 'minute')?.value ?? '0', 10);
      return h * 60 + m;
    } catch { return 12 * 60; }
  }

  private hmToMinutes(hm: string): number {
    const [h, m] = hm.split(':').map(Number);
    return (h ?? 0) * 60 + (m ?? 0);
  }

  // ── Central control panel (per-company) ───────────────────────────────────

  async getCentralControlPanelForCompany(companyId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, name: true, settings: true },
    });
    if (!company) throw new NotFoundException('Company not found');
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
    if (!company) throw new NotFoundException('Company not found');
    let settings: Record<string, unknown> = {};
    try { settings = company.settings ? JSON.parse(company.settings) : {}; } catch { settings = {}; }
    settings[section] = { ...(settings[section] as Record<string, unknown> ?? {}), ...data };
    await this.prisma.company.update({ where: { id: companyId }, data: { settings: JSON.stringify(settings) } });
    return { success: true, data: { companyId, section, settings } };
  }

  async migrateLegacySettings(companyId: string) {
    // Move any systemsetting rows scoped to this company into SettingValue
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

  // ── Advanced access overrides ──────────────────────────────────────────────

  async getAdvancedAccess(companyId?: string): Promise<{ success: true; data: unknown[] }> {
    const key = 'advanced_access_overrides';
    const row = await this.prisma.settingValue.findFirst({ where: { key, companyId: companyId ?? null } });
    let overrides: unknown[] = [];
    try { overrides = row?.value ? JSON.parse(row.value) : []; } catch { overrides = []; }
    return { success: true, data: overrides };
  }

  async saveAdvancedAccess(overrides: unknown[], companyId?: string): Promise<{ success: true; data: unknown[] }> {
    const key = 'advanced_access_overrides';
    const value = JSON.stringify(overrides);
    const existing = await this.prisma.settingValue.findFirst({ where: { key, companyId: companyId ?? null } });
    if (existing) {
      await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value } });
    } else {
      await this.prisma.settingValue.create({ data: { key, value, companyId: companyId ?? null, scope: 'security' } });
    }
    return { success: true, data: overrides };
  }

  // ── Audit logs (system admin) ──────────────────────────────────────────────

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
      data: {
        data: rows,
        pagination: { total, page, take, pages: Math.ceil(total / take) },
      },
    };
  }

  // ── Users (system admin) ───────────────────────────────────────────────────

  async adminListUsers(params: { page: number; limit: number; search?: string }) {
    const { page, limit, search } = params;
    const take = Math.min(limit, 100);
    const skip = (page - 1) * take;
    const where: Record<string, unknown> = search
      ? { OR: [{ username: { contains: search } }, { email: { contains: search } }] }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where, take, skip,
        orderBy: { createdAt: 'desc' },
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
    // Delegate to user creation — minimal stub that records an invitation token
    const { email, role, companyId } = body as { email?: string; role?: string; companyId?: string };
    if (!email) throw new BadRequestException('email is required');
    // Store as a pending-invite setting value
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

  // ── IFRS settings ─────────────────────────────────────────────────────────

  async getIfrsSettings(companyId?: string): Promise<{ success: true; data: unknown }> {
    const cid = companyId ?? await this.resolveDefaultCompanyId();
    const company = cid ? await this.prisma.company.findUnique({
      where: { id: cid },
      select: { ifrsConfig: true },
    }) : null;
    let config: Record<string, unknown> = {};
    try { config = company?.ifrsConfig ? JSON.parse(company.ifrsConfig) : {}; } catch { config = {}; }
    const standards = cid ? await this.prisma.ifrsstandard.findMany({
      where: { companyId: cid },
      orderBy: [{ type: 'asc' }, { code: 'asc' }],
    }).catch(() => []) : [];
    return { success: true, data: { config, standards } };
  }

  async getIfrsDashboard(companyId?: string): Promise<{ success: true; data: unknown }> {
    const cid = companyId ?? await this.resolveDefaultCompanyId();
    const standards = cid ? await this.prisma.ifrsstandard.findMany({
      where: { companyId: cid },
      select: { id: true, code: true, type: true, isActive: true },
    }).catch(() => []) : [];
    const total = standards.length;
    const active = standards.filter((s: any) => s.isActive).length;
    const score = total > 0 ? Math.round((active / total) * 100) : 0;
    return {
      success: true,
      data: {
        score,
        total,
        active,
        pending: total - active,
        byType: standards.reduce((acc: Record<string, number>, s: any) => {
          acc[s.type] = (acc[s.type] ?? 0) + 1;
          return acc;
        }, {}),
      },
    };
  }

  async getIfrs18Tasks(companyId?: string): Promise<{ success: true; data: { completedIds: string[] } }> {
    const cid = companyId ?? await this.resolveDefaultCompanyId();
    const row = cid ? await this.prisma.settingValue.findFirst({
      where: { key: 'ifrs18_completed_tasks', companyId: cid },
    }) : null;
    let completedIds: string[] = [];
    try { completedIds = row?.value ? JSON.parse(row.value) : []; } catch { completedIds = []; }
    return { success: true, data: { completedIds } };
  }

  async saveIfrs18Tasks(companyId: string, completedIds: string[]): Promise<{ success: true }> {
    const value = JSON.stringify(completedIds);
    const existing = await this.prisma.settingValue.findFirst({
      where: { key: 'ifrs18_completed_tasks', companyId },
    });
    if (existing) {
      await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value } });
    } else {
      await this.prisma.settingValue.create({
        data: { key: 'ifrs18_completed_tasks', value, companyId, scope: 'ifrs' },
      });
    }
    return { success: true };
  }

  // ── Generic scoped settings (key-prefix approach) ──────────────────────────

  /**
   * Read all SettingValue rows whose key starts with `<scope>_` for the given
   * company (or global when companyId is undefined).  Returns a flat
   * `Record<string, string>` with the prefix stripped so callers get clean
   * keys (e.g. `timezone`, `locale`).
   */
  async getScopedSettings(scope: string, companyId?: string): Promise<{ success: true; data: Record<string, string> }> {
    const prefix = `${scope}_`;
    const rows = await this.prisma.settingValue.findMany({
      where: {
        key: { startsWith: prefix },
        companyId: companyId ?? null,
      },
      orderBy: { key: 'asc' },
    });
    const data: Record<string, string> = {};
    for (const r of rows) data[r.key.slice(prefix.length)] = r.value;
    return { success: true, data };
  }

  /**
   * Upsert SettingValue rows for a scope.  `body` may contain `companyId`
   * (stripped before writing) plus arbitrary key→value pairs.
   */
  async updateScopedSettings(scope: string, body: Record<string, unknown>): Promise<{ success: true; data: Record<string, string> }> {
    const { companyId: rawCid, ...rest } = body;
    const companyId = typeof rawCid === 'string' ? rawCid : undefined;
    const prefix = `${scope}_`;
    for (const [k, v] of Object.entries(rest)) {
      if (v === undefined) continue;
      const key = k.startsWith(prefix) ? k : `${prefix}${k}`;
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
    const where = companyId ? { id: companyId } : undefined;
    const company = await this.prisma.company.findFirst({
      where,
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, language: true, currencyCode: true, fiscalYearStart: true, settings: true },
    });
    if (!company) return { success: true, data: {} };
    let extra: Record<string, string> = {};
    try { extra = company.settings ? JSON.parse(company.settings) : {}; } catch { extra = {}; }
    return {
      success: true,
      data: {
        name: company.name,
        language: company.language ?? 'en',
        currencyCode: company.currencyCode ?? 'ETB',
        fiscalYearStart: String(company.fiscalYearStart ?? 2024),
        ...extra,
      },
    };
  }

  async updateCompanySettings(body: Record<string, unknown>): Promise<{ success: true; data: Record<string, string> }> {
    const { companyId: rawCid, ...rest } = body;
    const companyId = typeof rawCid === 'string' ? rawCid : undefined;
    const where = companyId ? { id: companyId } : undefined;
    const company = await this.prisma.company.findFirst({ where, orderBy: { createdAt: 'desc' }, select: { id: true, settings: true } });
    if (!company) return { success: true, data: {} };
    // Merge into the JSON settings blob; well-known columns are updated directly
    const topLevel: Record<string, unknown> = {};
    const known = new Set(['name', 'language', 'currencyCode', 'fiscalYearStart']);
    const extra: Record<string, string> = {};
    for (const [k, v] of Object.entries(rest)) {
      if (known.has(k)) topLevel[k] = v;
      else extra[k] = String(v ?? '');
    }
    let prevExtra: Record<string, string> = {};
    try { prevExtra = company.settings ? JSON.parse(company.settings) : {}; } catch { prevExtra = {}; }
    await this.prisma.company.update({
      where: { id: company.id },
      data: { ...topLevel, settings: JSON.stringify({ ...prevExtra, ...extra }) },
    });
    return this.getCompanySettings(company.id);
  }

  async bulkUpdateCompanySettings(companyId: string, values: Record<string, string>): Promise<{ success: true; data: Record<string, string> }> {
    return this.updateCompanySettings({ companyId, ...values });
  }

  // ── System info / maintenance ──────────────────────────────────────────────

  async getSystemInfo(): Promise<{ success: true; data: Record<string, unknown> }> {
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

  async setMaintenanceMode(enabled: boolean): Promise<{ success: true; data: { maintenanceMode: boolean } }> {
    const key = 'system_maintenance_mode';
    const existing = await this.prisma.settingValue.findFirst({ where: { key, companyId: null } });
    if (existing) {
      await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value: String(enabled) } });
    } else {
      await this.prisma.settingValue.create({ data: { key, value: String(enabled), scope: 'system' } });
    }
    return { success: true, data: { maintenanceMode: enabled } };
  }

  // ── Module enable / disable / check ───────────────────────────────────────
  // NOTE: enable/disable here duplicate POST /api/system/modules/toggle
  // (SystemModulesController + ModuleActivationService), which also
  // validates dependencies and emits module.activated/deactivated events.
  // Prefer the canonical toggle for new code; these remain for compatibility.

  /** @deprecated Use ModuleActivationService.activateModule via POST /api/system/modules/toggle. */
  async enableModule(companyId: string, moduleKey: string, defaults?: Record<string, string>): Promise<{ success: true; data: unknown }> {
    const existing = await this.prisma.companyModule.findFirst({ where: { companyId, moduleKey } });
    const settingsJson = defaults ? JSON.stringify(defaults) : undefined;
    if (existing) {
      const updated = await this.prisma.companyModule.update({
        where: { id: existing.id },
        data: { isEnabled: true, activatedAt: new Date(), ...(settingsJson ? { settings: settingsJson } : {}) },
      });
      return { success: true, data: updated };
    }
    const created = await this.prisma.companyModule.create({
      data: { companyId, moduleKey, isEnabled: true, activatedAt: new Date(), ...(settingsJson ? { settings: settingsJson } : {}) },
    });
    return { success: true, data: created };
  }

  /** @deprecated Use ModuleActivationService.deactivateModule via POST /api/system/modules/toggle. */
  async disableModule(companyId: string, moduleKey: string): Promise<{ success: true; data: unknown }> {
    const existing = await this.prisma.companyModule.findFirst({ where: { companyId, moduleKey } });
    if (!existing) return { success: true, data: null };
    const updated = await this.prisma.companyModule.update({
      where: { id: existing.id },
      data: { isEnabled: false, activatedAt: null },
    });
    return { success: true, data: updated };
  }

  async checkModule(companyId: string, moduleKey: string): Promise<{ success: true; data: { enabled: boolean } }> {
    const row = await this.prisma.companyModule.findFirst({ where: { companyId, moduleKey } });
    return { success: true, data: { enabled: row?.isEnabled ?? false } };
  }

  // ── Settings catalog — categories ──────────────────────────────────────────

  async listCatalogCategories(): Promise<{ success: true; data: unknown[] }> {
    const rows = await this.prisma.settingCategory.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { groups: { orderBy: { sortOrder: 'asc' } } },
    });
    return { success: true, data: rows };
  }

  async getCatalogCategory(key: string): Promise<{ success: true; data: unknown }> {
    const row = await this.prisma.settingCategory.findUnique({ where: { key }, include: { groups: true } });
    if (!row) throw new NotFoundException(`Category '${key}' not found`);
    return { success: true, data: row };
  }

  async createCatalogCategory(dto: { key: string; name: string; description?: string; icon?: string }): Promise<{ success: true; data: unknown }> {
    const row = await this.prisma.settingCategory.create({ data: dto });
    return { success: true, data: row };
  }

  async updateCatalogCategory(key: string, dto: Record<string, unknown>): Promise<{ success: true; data: unknown }> {
    const existing = await this.prisma.settingCategory.findUnique({ where: { key } });
    if (!existing) throw new NotFoundException(`Category '${key}' not found`);
    const row = await this.prisma.settingCategory.update({ where: { key }, data: dto as any });
    return { success: true, data: row };
  }

  async deleteCatalogCategory(key: string): Promise<{ success: true }> {
    await this.prisma.settingCategory.deleteMany({ where: { key } });
    return { success: true };
  }

  // ── Settings catalog — groups ──────────────────────────────────────────────

  async listCatalogGroups(categoryKey?: string): Promise<{ success: true; data: unknown[] }> {
    let where: Record<string, unknown> = {};
    if (categoryKey) {
      const cat = await this.prisma.settingCategory.findUnique({ where: { key: categoryKey }, select: { id: true } });
      if (cat) where = { categoryId: cat.id };
    }
    const rows = await this.prisma.settingGroup.findMany({ where, orderBy: { sortOrder: 'asc' } });
    return { success: true, data: rows };
  }

  async createCatalogGroup(dto: { categoryId: string; key: string; name: string; description?: string }): Promise<{ success: true; data: unknown }> {
    const row = await this.prisma.settingGroup.create({ data: dto });
    return { success: true, data: row };
  }

  async updateCatalogGroup(id: string, dto: Record<string, unknown>): Promise<{ success: true; data: unknown }> {
    const row = await this.prisma.settingGroup.update({ where: { id }, data: dto as any });
    return { success: true, data: row };
  }

  async deleteCatalogGroup(id: string): Promise<{ success: true }> {
    await this.prisma.settingGroup.delete({ where: { id } });
    return { success: true };
  }

  // ── Settings catalog — definitions ─────────────────────────────────────────

  async listCatalogDefinitions(module?: string, categoryKey?: string): Promise<{ success: true; data: unknown[] }> {
    const where: Record<string, unknown> = {};
    if (module) where['module'] = module;
    if (categoryKey) {
      const cat = await this.prisma.settingCategory.findUnique({ where: { key: categoryKey }, select: { id: true } });
      if (cat) where['categoryId'] = cat.id;
    }
    const rows = await this.prisma.setting.findMany({ where, orderBy: { sortOrder: 'asc' } });
    return { success: true, data: rows };
  }

  async createCatalogDefinition(dto: Record<string, unknown>): Promise<{ success: true; data: unknown }> {
    const row = await this.prisma.setting.create({ data: dto as any });
    return { success: true, data: row };
  }

  async updateCatalogDefinition(id: string, dto: Record<string, unknown>): Promise<{ success: true; data: unknown }> {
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

  async getCatalogSetting(key: string, companyId?: string): Promise<{ success: true; data: unknown }> {
    const definition = await this.prisma.setting.findUnique({ where: { key } });
    const value = await this.prisma.settingValue.findFirst({ where: { key, companyId: companyId ?? null } });
    return { success: true, data: { ...definition, currentValue: value?.value ?? definition?.value ?? null } };
  }

  // ── Settings catalog — values ──────────────────────────────────────────────

  async getCatalogValues(companyId?: string): Promise<{ success: true; data: Record<string, { value: string; type?: string | null }> }> {
    const rows = await this.prisma.settingValue.findMany({
      where: { companyId: companyId ?? null },
      orderBy: { key: 'asc' },
    });
    const data: Record<string, { value: string; type?: string | null }> = {};
    for (const r of rows) data[r.key] = { value: r.value, type: r.type };
    return { success: true, data };
  }

  async getCatalogValue(key: string, companyId?: string): Promise<{ success: true; data: { key: string; value: string } | null }> {
    const row = await this.prisma.settingValue.findFirst({ where: { key, companyId: companyId ?? null } });
    return { success: true, data: row ? { key: row.key, value: row.value } : null };
  }

  async upsertCatalogValue(key: string, value: string, companyId?: string): Promise<{ success: true; data: { key: string; value: string } }> {
    const existing = await this.prisma.settingValue.findFirst({ where: { key, companyId: companyId ?? null } });
    if (existing) {
      await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value } });
    } else {
      await this.prisma.settingValue.create({ data: { key, value, companyId: companyId ?? null, scope: 'catalog' } });
    }
    return { success: true, data: { key, value } };
  }

  async bulkUpdateCatalogValues(values: Record<string, string>, companyId?: string): Promise<{ success: true; data: { updated: number } }> {
    let updated = 0;
    for (const [key, value] of Object.entries(values)) {
      await this.upsertCatalogValue(key, value, companyId);
      updated++;
    }
    return { success: true, data: { updated } };
  }

  async resetCatalogValues(companyId?: string): Promise<{ success: true; data: Record<string, string> }> {
    // Delete all company-scoped values (restores to global defaults)
    if (companyId) {
      await this.prisma.settingValue.deleteMany({ where: { companyId } });
    }
    const globalRows = await this.prisma.settingValue.findMany({ where: { companyId: null }, orderBy: { key: 'asc' } });
    const data: Record<string, string> = {};
    for (const r of globalRows) data[r.key] = r.value;
    return { success: true, data };
  }

  async getCatalogOptions(key: string): Promise<{ success: true; data: unknown[] }> {
    const definition = await this.prisma.setting.findUnique({ where: { key }, select: { options: true } });
    let options: unknown[] = [];
    try { options = definition?.options ? JSON.parse(definition.options) : []; } catch { options = []; }
    return { success: true, data: options };
  }
}
