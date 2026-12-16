import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateConstructionContractDto, ProgressBillingDto } from '../dto/construction.dto';
import Decimal from 'decimal.js';

@Injectable()
export class ConstructionContractService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateConstructionContractDto) {
    const customer = await this.prisma.party.findUnique({ where: { id: dto.customerId } });
    if (!customer) throw new NotFoundException(`Customer ${dto.customerId} not found`);

    return this.prisma.constructionContract.create({
      data: {
        tenantId: customer.tenantId,
        companyId: customer.companyId,
        contractNo: dto.contractNo,
        name: dto.name,
        customerId: dto.customerId,
        contractValue: new Decimal(dto.contractValue),
        startDate: dto.startDate,
        endDate: dto.endDate,
        retentionPct: new Decimal(dto.retentionPct ?? 10),
        status: 'ACTIVE',
        description: dto.description,
      },
    });
  }

  async findAll(customerId?: string) {
    const where: any = {};
    if (customerId) where.customerId = customerId;

    return this.prisma.constructionContract.findMany({
      where,
      include: { customer: true, boqItems: true, subcontracts: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const contract = await this.prisma.constructionContract.findUnique({
      where: { id },
      include: { customer: true, boqItems: true, subcontracts: true },
    });
    if (!contract) throw new NotFoundException(`Contract ${id} not found`);
    return contract;
  }

  async progressBilling(id: string, dto: ProgressBillingDto) {
    const contract = await this.findOne(id);
    const amount = new Decimal(dto.amount);
    const retentionPct = new Decimal(dto.retentionPct ?? contract.retentionPct);
    const retention = amount.mul(retentionPct).div(100);
    const netAmount = amount.minus(retention);

    return this.prisma.$transaction(async (tx) => {
      // Create progress billing record
      const billing = await tx.progressBilling.create({
        data: {
          tenantId: contract.tenantId,
          companyId: contract.companyId,
          contractId: contract.id,
          billingDate: dto.billingDate,
          amount: amount,
          retentionPct: retentionPct,
          retentionAmount: retention,
          netAmount: netAmount,
        },
      });

      return billing;
    });
  }
}