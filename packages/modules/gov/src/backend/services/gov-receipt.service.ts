import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateReceiptDto } from '../dto/gov-receipt.dto';
import Decimal from 'decimal.js';

@Injectable()
export class GovReceiptService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateReceiptDto) {
    const fund = await this.prisma.govFund.findUnique({
      where: { id: dto.fundId },
    });
    if (!fund) {
      throw new NotFoundException(`Fund ${dto.fundId} not found`);
    }

    // Generate receipt number
    const count = await this.prisma.revenueReceipt.count({
      where: { companyId: fund.companyId },
    });
    const receiptNo = `RR-${fund.companyId.slice(0, 8)}-${String(count + 1).padStart(6, '0')}`;

    return this.prisma.$transaction(async (tx) => {
      const receipt = await tx.revenueReceipt.create({
        data: {
          tenantId: fund.tenantId,
          companyId: fund.companyId,
          receiptNo,
          fundId: dto.fundId,
          source: dto.source,
          payerName: dto.payerName,
          payerTin: dto.payerTin,
          amount: new Decimal(dto.amount),
          reference: dto.reference,
        },
      });

      return receipt;
    });
  }

  async findAll(filters: { fundId?: string; source?: string } = {}) {
    const where: any = {};
    if (filters.fundId) where.fundId = filters.fundId;
    if (filters.source) where.source = filters.source;

    return this.prisma.revenueReceipt.findMany({
      where,
      include: { fund: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const receipt = await this.prisma.revenueReceipt.findUnique({
      where: { id },
      include: { fund: true },
    });
    if (!receipt) {
      throw new NotFoundException(`Receipt ${id} not found`);
    }
    return receipt;
  }
}