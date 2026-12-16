import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreatePromotionDto } from '../dto/commercial.dto';
import Decimal from 'decimal.js';

@Injectable()
export class PromotionService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreatePromotionDto) {
    return this.prisma.commercialPromotion.create({
      data: {
        name: dto.name,
        code: dto.code,
        startDate: dto.startDate,
        endDate: dto.endDate,
        type: dto.type,
        value: new Decimal(dto.value),
        applicableItemIds: dto.applicableItemIds ?? [],
        isActive: true,
      },
    });
  }

  async findAll(active?: boolean) {
    const where: any = {};
    if (active !== undefined) where.isActive = active;

    return this.prisma.commercialPromotion.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const promotion = await this.prisma.commercialPromotion.findUnique({
      where: { id },
    });
    if (!promotion) throw new NotFoundException(`Promotion ${id} not found`);
    return promotion;
  }
}