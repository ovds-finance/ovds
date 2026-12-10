import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { AccountingDeclarationService } from '@ovds/domains-accounting';

import { AuditLogService } from '../audit-log/audit-log.service';
import { PrismaService } from '../common/prisma.service';

export interface AccountingDeclarationListQuery {
  companyId?: string;
  period?: string;
  status?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class AccountingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
    private readonly domain: AccountingDeclarationService,
  ) {}

  async list(query: AccountingDeclarationListQuery) {
    const where: any = {};
    if (query.companyId) where.companyId = query.companyId;
    if (query.period) where.period = query.period;
    if (query.status) where.status = query.status;

    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const prisma = this.prisma as any;
    const [data, total] = await Promise.all([
      prisma.accountingDeclaration.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.accountingDeclaration.count({ where }),
    ]);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async get(id: string) {
    const prisma = this.prisma as any;
    const declaration = await prisma.accountingDeclaration.findUnique({
      where: { id },
      include: { lineItems: true, auditLogs: { orderBy: { createdAt: 'desc' } } },
    });
    if (!declaration) throw new NotFoundException('Accounting declaration not found');
    return declaration;
  }

  async create(dto: any, userId?: string) {
    const declaration: any = await this.domain.buildDeclaration(dto);
    await this.auditLogService.log(userId || '', 'ACCOUNTING_DECLARATION_CREATED', JSON.stringify({ period: declaration.period, type: declaration.type }));
    return declaration;
  }

  async validate(id: string, dto: any, userId?: string) {
    const prisma = this.prisma as any;
    const declaration: any = await prisma.accountingDeclaration.findUnique({ where: { id } });
    if (!declaration) throw new NotFoundException('Accounting declaration not found');
    if (declaration.status !== 'DRAFT') throw new BadRequestException('Only DRAFT declarations can be validated');

    const validated: any = await this.domain.validateDeclaration(id, dto.remarks);
    await this.auditLogService.log(userId || '', 'ACCOUNTING_DECLARATION_VALIDATED', JSON.stringify({ remarks: dto.remarks }));
    return validated;
  }

  async submit(id: string, dto: any, userId?: string) {
    const prisma = this.prisma as any;
    const declaration: any = await prisma.accountingDeclaration.findUnique({ where: { id } });
    if (!declaration) throw new NotFoundException('Accounting declaration not found');
    if (declaration.status !== 'VALIDATED') throw new BadRequestException('Only VALIDATED declarations can be submitted');

    const submitted: any = await this.domain.submitDeclaration(id, dto.certificationNote, userId);
    await this.auditLogService.log(userId || '', 'ACCOUNTING_DECLARATION_SUBMITTED', JSON.stringify({ certificationNote: dto.certificationNote }));
    return submitted;
  }

  async amend(id: string, dto: any, userId?: string) {
    const prisma = this.prisma as any;
    const declaration: any = await prisma.accountingDeclaration.findUnique({ where: { id } });
    if (!declaration) throw new NotFoundException('Accounting declaration not found');
    if (declaration.status !== 'REJECTED' && declaration.status !== 'SUBMITTED') {
      throw new BadRequestException('Only REJECTED or SUBMITTED declarations can be amended');
    }

    const amended: any = await this.domain.amendDeclaration(id, dto);
    await this.auditLogService.log(userId || '', 'ACCOUNTING_DECLARATION_AMENDED', JSON.stringify({ amendmentReason: dto.amendmentReason }));
    return amended;
  }

  async acknowledge(id: string, dto: any, userId?: string) {
    const prisma = this.prisma as any;
    const declaration: any = await prisma.accountingDeclaration.findUnique({ where: { id } });
    if (!declaration) throw new NotFoundException('Accounting declaration not found');
    if (declaration.status !== 'ACCEPTED') throw new BadRequestException('Only ACCEPTED declarations can be acknowledged');

    const acknowledged: any = await this.domain.acknowledgeDeclaration(id, dto.acknowledgementNote, userId);
    await this.auditLogService.log(userId || '', 'ACCOUNTING_DECLARATION_ACKNOWLEDGED', JSON.stringify({ acknowledgementNote: dto.acknowledgementNote }));
    return acknowledged;
  }

  async getAuditLog(id: string) {
    const prisma = this.prisma as any;
    const logs = await prisma.accountingDeclarationAuditLog.findMany({
      where: { declarationId: id },
      orderBy: { createdAt: 'desc' },
    });
    return logs;
  }

  async periodChecklist(query: any) {
    return this.domain.getPeriodCloseChecklist(query.companyId, query.period);
  }

  async runPeriodClose(dto: any) {
    return this.domain.runPeriodClose(dto.companyId, dto.period);
  }

  async certifyPeriodClose(dto: any, userId?: string) {
    return this.domain.certifyPeriodClose(dto.companyId, dto.period, dto.certificationNote, userId);
  }

  async vatReconciliation(id: string) {
    return this.domain.buildVatReconciliation(id);
  }

  async payeReconciliation(id: string) {
    return this.domain.buildPayeReconciliation(id);
  }

  async customsReconciliation(id: string) {
    return this.domain.buildCustomsReconciliation(id);
  }
}
