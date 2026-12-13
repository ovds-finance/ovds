import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { INSA_COMPLIANCE_CHECKLIST, getInsaComplianceSummary } from '@ovds/shared';
import { PrismaService } from '../common/prisma.service';
@Injectable()
export class EimsCyberAuditService {
  private readonly logger = new Logger(EimsCyberAuditService.name);
  constructor(private readonly prisma: PrismaService) {}

  // ── Cyber Audit ──────────────────────────────────────────────────────────────

  async listCyberAudits(companyId: string) {
    const rows = await this.prisma.cyberAudit.findMany({
      where: { companyId },
      include: {
        _count: { select: { metrics: true, findings: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, data: rows };
  }

  async getCyberAudit(companyId: string, id: string) {
    const row = await this.prisma.cyberAudit.findFirst({
      where: { id, companyId },
      include: { metrics: true, findings: true },
    });
    if (!row) throw new NotFoundException(`Cyber audit ${id} not found`);
    return { success: true, data: row };
  }

  async createCyberAudit(companyId: string, dto: {
    title: string;
    description?: string;
    conductedBy?: string;
  }) {
    const row = await this.prisma.cyberAudit.create({
      data: {
        companyId,
        title: dto.title,
        description: dto.description,
        conductedBy: dto.conductedBy,
        status: 'SCHEDULED',
      },
    });

    // Pre-populate metrics from the INSA checklist so the auditor just fills in results.
    if (Array.isArray(INSA_COMPLIANCE_CHECKLIST) && INSA_COMPLIANCE_CHECKLIST.length > 0) {
      await this.prisma.cyberAuditMetric.createMany({
        data: (INSA_COMPLIANCE_CHECKLIST as Array<{
          id: string; area: string; metric: string; requirement: string; explanation?: string;
        }>).map((item) => ({
          auditId: row.id,
          areaNumber: item.id.split('.')[0] ?? item.id,
          areaName: item.area,
          metricNumber: item.id,
          metricName: item.metric,
          requirement: item.requirement,
          explanation: item.explanation ?? null,
          status: 'PENDING',
        })),
      });
    }

    return { success: true, data: row };
  }

  async updateCyberAudit(companyId: string, id: string, dto: {
    title?: string; description?: string; conductedBy?: string;
  }) {
    const row = await this.prisma.cyberAudit.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Cyber audit ${id} not found`);
    const updated = await this.prisma.cyberAudit.update({
      where: { id },
      data: {
        title: dto.title,
        description: dto.description,
        conductedBy: dto.conductedBy,
      },
    });
    return { success: true, data: updated };
  }

  async deleteCyberAudit(companyId: string, id: string) {
    const row = await this.prisma.cyberAudit.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Cyber audit ${id} not found`);
    await this.prisma.cyberAudit.delete({ where: { id } });
    return { success: true };
  }

  async startCyberAudit(companyId: string, id: string) {
    const row = await this.prisma.cyberAudit.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Cyber audit ${id} not found`);
    const updated = await this.prisma.cyberAudit.update({
      where: { id },
      data: { status: 'IN_PROGRESS', startedAt: new Date() },
    });
    return { success: true, data: updated };
  }

  async completeCyberAudit(companyId: string, id: string) {
    const row = await this.prisma.cyberAudit.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Cyber audit ${id} not found`);
    const updated = await this.prisma.cyberAudit.update({
      where: { id },
      data: { status: 'COMPLETED', completedAt: new Date() },
    });
    return { success: true, data: updated };
  }

  async getCyberAuditChecklist() {
    return {
      success: true,
      data: {
        checklist: INSA_COMPLIANCE_CHECKLIST,
        summary: getInsaComplianceSummary(),
      },
    };
  }

  async getCyberAuditSummary(companyId: string, id: string) {
    const row = await this.prisma.cyberAudit.findFirst({
      where: { id, companyId },
      include: {
        metrics: { select: { status: true } },
        findings: { select: { severity: true, status: true } },
      },
    });
    if (!row) throw new NotFoundException(`Cyber audit ${id} not found`);

    const totalMetrics = row.metrics.length;
    const compliant = row.metrics.filter((m) => m.status === 'COMPLIANT').length;
    const nonCompliant = row.metrics.filter((m) => m.status === 'NON_COMPLIANT').length;
    const partial = row.metrics.filter((m) => m.status === 'PARTIAL').length;
    const score = totalMetrics > 0 ? Math.round(((compliant + partial * 0.5) / totalMetrics) * 100) : 0;

    const findingsBySeverity = {
      CRITICAL: row.findings.filter((f) => f.severity === 'CRITICAL').length,
      HIGH: row.findings.filter((f) => f.severity === 'HIGH').length,
      MEDIUM: row.findings.filter((f) => f.severity === 'MEDIUM').length,
      LOW: row.findings.filter((f) => f.severity === 'LOW').length,
    };
    const openFindings = row.findings.filter((f) => f.status === 'OPEN').length;

    return {
      success: true,
      data: {
        auditId: id,
        status: row.status,
        score,
        totalMetrics,
        compliant,
        nonCompliant,
        partial,
        findingsBySeverity,
        openFindings,
      },
    };
  }

  async getCyberAuditMetrics(companyId: string, id: string) {
    const row = await this.prisma.cyberAudit.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Cyber audit ${id} not found`);
    const metrics = await this.prisma.cyberAuditMetric.findMany({
      where: { auditId: id },
      orderBy: [{ areaNumber: 'asc' }, { metricNumber: 'asc' }],
    });
    return { success: true, data: metrics };
  }

  async updateCyberAuditMetric(companyId: string, auditId: string, metricId: string, dto: {
    status?: string;
    evidence?: string;
    remarks?: string;
  }) {
    const audit = await this.prisma.cyberAudit.findFirst({ where: { id: auditId, companyId } });
    if (!audit) throw new NotFoundException(`Cyber audit ${auditId} not found`);
    const updated = await this.prisma.cyberAuditMetric.update({
      where: { id: metricId },
      data: {
        status: dto.status,
        evidence: dto.evidence,
        remarks: dto.remarks,
      },
    });
    return { success: true, data: updated };
  }

  async getCyberAuditFindings(companyId: string, id: string) {
    const row = await this.prisma.cyberAudit.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Cyber audit ${id} not found`);
    const findings = await this.prisma.cyberAuditFinding.findMany({
      where: { auditId: id },
      orderBy: [{ severity: 'asc' }, { createdAt: 'desc' }],
    });
    return { success: true, data: findings };
  }

  async createCyberAuditFinding(companyId: string, auditId: string, dto: {
    severity: string;
    title: string;
    description: string;
    remediation?: string;
    assignedTo?: string;
    metricId?: string;
  }) {
    const audit = await this.prisma.cyberAudit.findFirst({ where: { id: auditId, companyId } });
    if (!audit) throw new NotFoundException(`Cyber audit ${auditId} not found`);
    const row = await this.prisma.cyberAuditFinding.create({
      data: {
        auditId,
        severity: dto.severity,
        title: dto.title,
        description: dto.description,
        remediation: dto.remediation,
        assignedTo: dto.assignedTo,
        metricId: dto.metricId,
        status: 'OPEN',
      },
    });
    return { success: true, data: row };
  }

  async updateCyberAuditFinding(companyId: string, auditId: string, findingId: string, dto: {
    severity?: string;
    title?: string;
    description?: string;
    remediation?: string;
    status?: string;
    assignedTo?: string;
  }) {
    const audit = await this.prisma.cyberAudit.findFirst({ where: { id: auditId, companyId } });
    if (!audit) throw new NotFoundException(`Cyber audit ${auditId} not found`);
    const updated = await this.prisma.cyberAuditFinding.update({
      where: { id: findingId },
      data: {
        severity: dto.severity,
        title: dto.title,
        description: dto.description,
        remediation: dto.remediation,
        status: dto.status,
        assignedTo: dto.assignedTo,
        resolvedAt: dto.status === 'RESOLVED' ? new Date() : undefined,
      },
    });
    return { success: true, data: updated };
  }

  async deleteCyberAuditFinding(companyId: string, auditId: string, findingId: string) {
    const audit = await this.prisma.cyberAudit.findFirst({ where: { id: auditId, companyId } });
    if (!audit) throw new NotFoundException(`Cyber audit ${auditId} not found`);
    await this.prisma.cyberAuditFinding.delete({ where: { id: findingId } });
    return { success: true };
  }

  // ── Master Compliance Checklist ──────────────────────────────────────────────

}