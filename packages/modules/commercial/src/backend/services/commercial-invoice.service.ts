import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateCommercialInvoiceDto, CommercialInvoiceLineDto } from '../dto/commercial.dto';
import Decimal from 'decimal.js';

@Injectable()
export class CommercialInvoiceService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCommercialInvoiceDto) {
    const customer = await this.prisma.party.findUnique({ where: { id: dto.customerId } });
    if (!customer) throw new NotFoundException(`Customer ${dto.customerId} not found`);

    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.commercialInvoice.create({
        data: {
          tenantId: customer.tenantId,
          companyId: customer.companyId,
          customerId: dto.customerId,
          status: 'DRAFT',
          lines: {
            create: dto.lines.map(l => ({
              itemId: l.itemId,
              quantity: new Decimal(l.quantity),
              unitPrice: new Decimal(l.unitPrice),
              discountPct: new Decimal(l.discountPct ?? 0),
              lineTotal: new Decimal(l.quantity).mul(l.unitPrice).mul(
                new Decimal(1).minus(new Decimal(l.discountPct ?? 0).div(100))
              ),
            })),
          },
        },
        include: { lines: { include: { item: true } } },
      });

      return invoice;
    });
  }

  async findAll(filters: { customerId?: string; status?: string } = {}) {
    const where: any = {};
    if (filters.customerId) where.customerId = filters.customerId;
    if (filters.status) where.status = filters.status;

    return this.prisma.commercialInvoice.findMany({
      where,
      include: { customer: true, lines: { include: { item: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const invoice = await this.prisma.commercialInvoice.findUnique({
      where: { id },
      include: { customer: true, lines: { include: { item: true } } },
    });
    if (!invoice) throw new NotFoundException(`Invoice ${id} not found`);
    return invoice;
  }
}