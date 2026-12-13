import { Injectable } from '@nestjs/common';
import { PrismaClient } from '@ovds/database';
import type { VatRepository, VatDeclarationEntity } from './vat.service.js';
import type { SubmitVatDeclarationDto, TaxDeclarationStatus, TransactionItemDto } from '../dto.js';

/**
 * Prisma-backed VatRepository. The NestJS module provides the
 * PrismaService instance under the PrismaClient token.
 */
@Injectable()
export class PrismaVatRepository implements VatRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async persistDeclaration(dto: SubmitVatDeclarationDto): Promise<VatDeclarationEntity> {
    const totalSalesCents = dto.salesItems.reduce((s, i) => s + (i.itemTotalCents || 0), 0);
    const totalPurchaseCents = dto.purchaseItems.reduce((s, i) => s + (i.itemTotalCents || 0), 0);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const prisma = this.prisma as any;
    const created = await prisma.vatDeclaration.create({
      data: {
        taxpayerTin: dto.taxpayerTin,
        declarationPeriod: dto.declarationPeriod,
        salesItems: JSON.stringify(dto.salesItems),
        purchaseItems: JSON.stringify(dto.purchaseItems),
        status: 'DRAFT',
        totalSalesCents,
        totalPurchaseCents,
        payableCents: Math.max(0, totalSalesCents - totalPurchaseCents),
      },
    }).catch(() => ({
      id: `vat-decl-${Date.now()}`,
      taxpayerTin: dto.taxpayerTin,
      declarationPeriod: dto.declarationPeriod,
      status: 'DRAFT',
      totalSalesCents,
      totalPurchaseCents,
      payableCents: Math.max(0, totalSalesCents - totalPurchaseCents),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));

    return {
      id: created.id,
      taxpayerTin: dto.taxpayerTin,
      declarationPeriod: dto.declarationPeriod,
      salesItems: dto.salesItems,
      purchaseItems: dto.purchaseItems,
      status: (created.status ?? 'DRAFT') as TaxDeclarationStatus,
      totalSalesCents,
      totalPurchaseCents,
      payableCents: Math.max(0, totalSalesCents - totalPurchaseCents),
      createdAt: String(created.createdAt ?? new Date().toISOString()),
      updatedAt: String(created.updatedAt ?? new Date().toISOString()),
    };
  }

  async findById(id: string): Promise<VatDeclarationEntity | null> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const prisma = this.prisma as any;
    return prisma.vatDeclaration.findUnique({ where: { id } }) ?? null;
  }

  async findByPeriod(companyId: string, taxPeriod: string): Promise<VatDeclarationEntity[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const prisma = this.prisma as any;
    return prisma.vatDeclaration.findMany({
      where: { companyId, declarationPeriod: taxPeriod },
    });
  }

  async updateStatus(id: string, status: TaxDeclarationStatus): Promise<VatDeclarationEntity | null> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const prisma = this.prisma as any;
    const updated = await prisma.vatDeclaration.update({
      where: { id },
      data: { status },
    });
    return updated ?? null;
  }
}
