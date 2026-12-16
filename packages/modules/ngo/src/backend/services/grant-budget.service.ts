import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateGrantBudgetDto, GrantBudgetLineDto } from '../dto/ngo.dto';
import Decimal from 'decimal.js';

@Injectable()
export class GrantBudgetService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateGrantBudgetDto) {
    const agreement = await this.prisma.grantAgreement.findUnique({ where: { id: dto.grantAgreementId } });
    if (!agreement) throw new NotFoundException(`Grant agreement ${dto.grantAgreementId} not found`);

    return this.prisma.$transaction(async (tx) => {
      return Promise.all(dto.lines.map(async (line) => tx.grantBudgetLine.create({
        data: {
          tenantId: agreement.tenantId,
          companyId: agreement.companyId,
          grantAgreementId: dto.grantAgreementId,
          budgetCategory: line.budgetCategory,
          accountCode: line.accountCode,
          budgetedAmount: new Decimal(line.budgetedAmount),
          expendedAmount: new Decimal(0),
        },
      })));
    });
  }

  async findAll(grantAgreementId: string) {
    return this.prisma.grantBudgetLine.findMany({
      where: { grantAgreementId },
      orderBy: { budgetCategory: 'asc' },
    });
  }
}