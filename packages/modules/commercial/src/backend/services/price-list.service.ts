import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreatePriceListDto, PriceListLineDto } from '../dto/commercial.dto';
import Decimal from 'decimal.js';

@Injectable()
export class PriceListService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreatePriceListDto) {
    return this.prisma.$transaction(async (tx) => {
      const priceList = await tx.priceList.create({
        data: {
          name: dto.name,
          code: dto.code,
          effectiveFrom: dto.effectiveFrom,
          effectiveTo: dto.effectiveTo,
          lines: {
            create: dto.lines.map(l => ({
              itemId: l.itemId,
              price: new Decimal(l.price),
              minQuantity: new Decimal(l.minQuantity ?? 1),
              discountPct: new Decimal(l.discountPct ?? 0),
            })),
          },
        },
        include: { lines: { include: { item: true } } },
      });

      return priceList;
    });
  }

  async findAll() {
    return this.prisma.priceList.findMany({
      include: { lines: { include: { item: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const priceList = await this.prisma.priceList.findUnique({
      where: { id },
      include: { lines: { include: { item: true } } },
    });
    if (!priceList) throw new NotFoundException(`Price list ${id} not found`);
    return priceList;
  }
}