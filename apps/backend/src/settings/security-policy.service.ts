import { Injectable, NotFoundException, Logger } from '@nestjs/common';

import { bustPolicyCache } from '../auth/access-policy/access-policy.service';
import { PrismaService } from '../common/prisma.service';

import type { SaveSecurityPolicyDto, TestSecurityPolicyDto } from './dto/security-policy.dto';

/** Default sensitive permissions — mirrors access-policy.service.ts */
const DEFAULT_SENSITIVE_PERMS = new Set([
  'fund_transfers:approve', 'payroll:approve', 'payroll:admin',
  'users:delete', 'vat:file', 'companies:delete', 'role_permissions:write',
  'system:deploy', 'banking:kyc:approve', 'banking:aml:flag',
  'period_close:write', 'audit_logs:write', 'external_audit:certify',
  'ifrs10:consolidation:approve',
]);

@Injectable()
export class SecurityPolicyService {
  private readonly logger = new Logger(SecurityPolicyService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getSecurityPolicy(companyId?: string) {
    const where = companyId ? { id: companyId } : undefined;
    const company = await (this.prisma as any).company.findFirst({
      where,
      orderBy: { createdAt: 'desc' as const },
      select: { id: true, name: true, securityPolicy: true },
    });
    if (!company) return { success: true, data: null };
    let parsed: Record<string, unknown> | null = null;
    try { parsed = company.securityPolicy ? JSON.parse(company.securityPolicy) : null; } catch { parsed = null; }
    return { success: true, data: { companyId: company.id, companyName: company.name, policy: parsed } };
  }

  async saveSecurityPolicy(body: SaveSecurityPolicyDto, actor?: { userId?: string; role?: string }) {
    const { companyId, ...policyFields } = body;
    const where = companyId ? { id: companyId } : undefined;
    const company = await (this.prisma as any).company.findFirst({
      where,
      orderBy: { createdAt: 'desc' as const },
      select: { id: true, securityPolicy: true },
    });
    if (!company) throw new NotFoundException('Company not found');

    let previous: Record<string, unknown> = {};
    try { previous = company.securityPolicy ? JSON.parse(company.securityPolicy) : {}; } catch { previous = {}; }

    const merged: Record<string, unknown> = { ...previous };
    if (policyFields.ipWhitelist    !== undefined) merged.ipWhitelist    = policyFields.ipWhitelist;
    if (policyFields.allowedHours   !== undefined) merged.allowedHours   = policyFields.allowedHours;
    if (policyFields.mfaRequired    !== undefined) merged.mfaRequired    = policyFields.mfaRequired;
    if (policyFields.sensitivePerms !== undefined) merged.sensitivePerms = policyFields.sensitivePerms;

    await (this.prisma as any).company.update({
      where: { id: company.id },
      data: { securityPolicy: JSON.stringify(merged) },
    });

    bustPolicyCache(company.id);
    this.writeAuditLog(company.id, actor, previous, merged).catch(() => {/* silent */});

    return { success: true, data: { companyId: company.id, policy: merged } };
  }

  async testSecurityPolicy(body: TestSecurityPolicyDto) {
    const companyId = body.companyId ?? await this.resolveDefaultCompanyId();
    if (!companyId) return { success: false, error: 'No company found' };

    const policyRes = await this.getSecurityPolicy(companyId);
    const policy = (policyRes.data as any)?.policy as {
      ipWhitelist?: string[];
      allowedHours?: { start: string; end: string; timezone: string } | null;
      mfaRequired?: boolean;
      sensitivePerms?: string[];
    } | null ?? {};

    const permissions  = body.permissions ?? ['fund_transfers:approve'];
    const ipAddress    = body.ipAddress ?? null;
    const requestTime  = body.requestTime ? new Date(body.requestTime) : new Date();
    const mfaVerified  = body.mfaVerified ?? false;

    const tenantSensitive = (policy.sensitivePerms?.length)
      ? new Set([...DEFAULT_SENSITIVE_PERMS, ...policy.sensitivePerms])
      : DEFAULT_SENSITIVE_PERMS;

    const exercisesSensitivePerm = permissions.some(p => tenantSensitive.has(p));
    const checks: Array<{ check: string; result: 'pass' | 'fail' | 'skipped'; reason: string }> = [];

    if (!exercisesSensitivePerm) {
      checks.push({ check: 'sensitive-perm-gate', result: 'skipped',
        reason: `None of [${permissions.join(', ')}] is in the sensitive permissions set.` });
      return { success: true, data: { allowed: true, checks, policy } };
    }

    checks.push({ check: 'sensitive-perm-gate', result: 'pass',
      reason: `Permission(s) [${permissions.filter(p => tenantSensitive.has(p)).join(', ')}] trigger ABAC checks.` });

    // IP whitelist
    if (policy.ipWhitelist?.length) {
      if (!ipAddress) {
        checks.push({ check: 'ip-whitelist', result: 'fail', reason: 'No client IP provided.' });
        return { success: true, data: { allowed: false, checks, policy } };
      }
      const bare    = ipAddress.replace(/^::ffff:/, '');
      const allowed = policy.ipWhitelist.some(cidr => this.ipMatchesCidr(bare, cidr));
      checks.push({ check: 'ip-whitelist', result: allowed ? 'pass' : 'fail',
        reason: allowed
          ? `IP ${ipAddress} matches whitelist.`
          : `IP ${ipAddress} is NOT in whitelist [${policy.ipWhitelist.join(', ')}].` });
      if (!allowed) return { success: true, data: { allowed: false, checks, policy } };
    } else {
      checks.push({ check: 'ip-whitelist', result: 'skipped', reason: 'No IP whitelist configured.' });
    }

    // Time window
    if (policy.allowedHours) {
      const { start, end, timezone } = policy.allowedHours;
      const nowMin   = this.minutesInTz(requestTime, timezone);
      const inWindow = nowMin >= this.hmToMinutes(start) && nowMin <= this.hmToMinutes(end);
      const nowHm    = `${String(Math.floor(nowMin / 60)).padStart(2, '0')}:${String(nowMin % 60).padStart(2, '0')}`;
      checks.push({ check: 'time-window', result: inWindow ? 'pass' : 'fail',
        reason: inWindow
          ? `Current time ${nowHm} (${timezone}) is within ${start}–${end}.`
          : `Current time ${nowHm} (${timezone}) is OUTSIDE ${start}–${end}.` });
      if (!inWindow) return { success: true, data: { allowed: false, checks, policy } };
    } else {
      checks.push({ check: 'time-window', result: 'skipped', reason: 'No time-window configured.' });
    }

    // MFA
    if (policy.mfaRequired) {
      const ok = mfaVerified;
      checks.push({ check: 'mfa', result: ok ? 'pass' : 'fail',
        reason: ok ? 'MFA is verified.' : `MFA required but mfaVerified=${mfaVerified}.` });
      if (!ok) return { success: true, data: { allowed: false, checks, policy } };
    } else {
      checks.push({ check: 'mfa', result: 'skipped', reason: 'MFA not required.' });
    }

    return { success: true, data: { allowed: true, checks, policy } };
  }

  async getSecurityPolicyHistory(companyId?: string, limit = 20) {
    const cid = companyId ?? await this.resolveDefaultCompanyId();
    if (!cid) return { success: true, data: [] };
    const rows = await (this.prisma as any).auditLog.findMany({
      where: { companyId: cid, action: { in: ['SECURITY_POLICY_UPDATED', 'ACCESS_DENIED'] } },
      orderBy: { createdAt: 'desc' as const },
      take: Math.min(limit, 100),
      select: {
        id: true, action: true, userId: true, companyId: true, details: true, createdAt: true,
        user: { select: { id: true, username: true, email: true } },
      },
    });
    const data = rows.map((r: any) => {
      let details: Record<string, unknown> = {};
      try { details = r.details ? JSON.parse(r.details) : {}; } catch { details = {}; }
      return { id: r.id, action: r.action, userId: r.userId,
        userName: r.user?.username ?? r.user?.email ?? null, companyId: r.companyId, details, createdAt: r.createdAt };
    });
    return { success: true, data };
  }

  async getAllSecurityPolicies() {
    const companies = await (this.prisma as any).company.findMany({
      select: { id: true, name: true, securityPolicy: true, createdAt: true },
      orderBy: { name: 'asc' as const },
    });
    const denialRows: Array<{ companyId: string; _count: number }> = await (this.prisma as any).auditLog
      .groupBy({
        by: ['companyId'],
        where: { action: 'ACCESS_DENIED', companyId: { in: companies.map((c: any) => c.id) } },
        _count: { id: true },
      }).catch(() => []);
    const denialMap = new Map<string, number>(denialRows.map((r: any) => [r.companyId, r._count?.id ?? 0]));
    const data = companies.map((c: any) => {
      let policy: Record<string, unknown> | null = null;
      try { policy = c.securityPolicy ? JSON.parse(c.securityPolicy) : null; } catch { policy = null; }
      const score = this.calcPolicyScore(policy);
      return { companyId: c.id, companyName: c.name, createdAt: c.createdAt,
        score, scoreLabel: score >= 70 ? 'Strong' : score >= 40 ? 'Moderate' : 'Weak',
        denialCount: denialMap.get(c.id) ?? 0, policy };
    });
    return { success: true, data };
  }

  async resetSecurityPolicy(companyId?: string, actor?: { userId?: string; role?: string }) {
    const where = companyId ? { id: companyId } : undefined;
    const company = await (this.prisma as any).company.findFirst({
      where, orderBy: { createdAt: 'desc' as const }, select: { id: true, securityPolicy: true },
    });
    if (!company) throw new NotFoundException('Company not found');
    let previous: Record<string, unknown> = {};
    try { previous = company.securityPolicy ? JSON.parse(company.securityPolicy) : {}; } catch { previous = {}; }
    await (this.prisma as any).company.update({ where: { id: company.id }, data: { securityPolicy: null } });
    bustPolicyCache(company.id);
    this.writeAuditLog(company.id, actor, previous, {}).catch(() => {/* silent */});
    return { success: true, data: { companyId: company.id, policy: null } };
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  private async resolveDefaultCompanyId(): Promise<string | null> {
    const c = await (this.prisma as any).company.findFirst({ orderBy: { createdAt: 'desc' as const }, select: { id: true } });
    return c?.id ?? null;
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
          action: 'SECURITY_POLICY_UPDATED',
          userId: actor?.userId ?? null,
          companyId,
          details: JSON.stringify({ changedBy: actor?.role ?? 'unknown', diff: this.buildPolicyDiff(previous, next), snapshot: next }),
        },
      });
    } catch (err) {
      this.logger.warn(`Failed to write SECURITY_POLICY_UPDATED audit log: ${err}`);
    }
  }

  private buildPolicyDiff(prev: Record<string, unknown>, next: Record<string, unknown>) {
    const diff: Record<string, { from: unknown; to: unknown }> = {};
    const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
    for (const k of keys) {
      const from = prev[k] ?? null;
      const to   = next[k] ?? null;
      if (JSON.stringify(from) !== JSON.stringify(to)) diff[k] = { from, to };
    }
    return diff;
  }

  private calcPolicyScore(policy: Record<string, unknown> | null): number {
    if (!policy) return 0;
    let score = 0;
    if (Array.isArray(policy['ipWhitelist'])   && (policy['ipWhitelist'] as string[]).length > 0) score += 35;
    if (policy['allowedHours'])  score += 25;
    if (policy['mfaRequired'])   score += 30;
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
      const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(date);
      const h = parseInt(parts.find(p => p.type === 'hour')?.value ?? '0', 10);
      const m = parseInt(parts.find(p => p.type === 'minute')?.value ?? '0', 10);
      return h * 60 + m;
    } catch { return 12 * 60; }
  }

  private hmToMinutes(hm: string): number {
    const [h, m] = hm.split(':').map(Number);
    return (h ?? 0) * 60 + (m ?? 0);
  }
}
