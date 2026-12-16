import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateEncumbranceDto, ReleaseEncumbranceDto } from '../dto/gov-encumbrance.dto';
import Decimal from 'decimal.js';

@Injectable()
export class GovEncumbranceService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateEncumbranceDto) {
    const budgetVote = await this.prisma.budgetVote.findUnique({
      where: { id: dto.budgetVoteId },
    });
    if (!budgetVote) {
      throw new NotFoundException(`Budget vote ${dto.budgetVoteId} not found`);
    }

    const amount = new Decimal(dto.encumberedAmount);
    const available = new Decimal(budgetVote.revisedAmount)
      .minus(budgetVote.committedAmount)
      .minus(budgetVote.expendedAmount);

    if (amount.gt(available)) {
      throw new BadRequestException(
        `IPSAS24_INSUFFICIENT_BUDGET: Available=${available.toFixed(2)}, Requested=${amount.toFixed(2)}`
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const encumbrance = await tx.encumbrance.create({
        data: {
          tenantId: budgetVote.tenantId,
          companyId: budgetVote.companyId,
          budgetVoteId: dto.budgetVoteId,
          poOrContractRef: dto.poOrContractRef,
          vendorId: dto.vendorId,
          encumberedAmount: amount,
          liquidatedAmount: new Decimal(0),
          status: 'OPEN',
        },
      });

      await tx.budgetVote.update({
        where: { id: dto.budgetVoteId },
        data: { committedAmount: { increment: amount } },
      });

      return encumbrance;
    });
  }

  async findAll(filters: { budgetVoteId?: string; status?: string } = {}) {
    const where: any = {};
    if (filters.budgetVoteId) where.budgetVoteId = filters.budgetVoteId;
    if (filters.status) where.status = filters.status;

    return this.prisma.encumbrance.findMany({
      where,
      include: { budgetVote: { include: { fund: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const encumbrance = await this.prisma.encumbrance.findUnique({
      where: { id },
      include: { budgetVote: { include: { fund: true } } },
    });
    if (!encumbrance) {
      throw new NotFoundException(`Encumbrance ${id} not found`);
    }
    return encumbrance;
  }

  async release(id: string, dto: ReleaseEncumbranceDto) {
    const encumbrance = await this.prisma.encumbrance.findUnique({
      where: { id },
      include: { budgetVote: true },
    });
    if (!encumbrance) {
      throw new NotFoundException(`Encumbrance ${id} not found`);
    }

    if (encumbrance.status !== 'OPEN' && encumbrance.status !== 'PARTIAL') {
      throw new BadRequestException(`Cannot release encumbrance with status ${encumbrance.status}`);
    }

    const amount = new Decimal(dto.liquidatedAmount);
    const remaining = new Decimal(encumbrance.encumberedAmount).minus(encumbrance.liquidatedAmount);

    if (amount.gt(remaining)) {
      throw new BadRequestException(`Liquidation amount exceeds remaining encumbrance`);
    }

    return this.prisma.$transaction(async (tx) => {
      const newLiquidated = new Decimal(encumbrance.liquidatedAmount).plus(amount);
      const newStatus = newLiquidated.gte(encumbrance.encumberedAmount) ? 'LIQUIDATED' : 'PARTIAL';

      await tx.encumbrance.update({
        where: { id },
        data: {
          liquidatedAmount: newLiquidated,
          status: newStatus,
        },
      });

      await tx.budgetVote.update({
        where: { id: encumbrance.budgetVoteId },
        data: {
          committedAmount: { decrement: amount },
          expendedAmount: { increment: amount },
        },
      });

      return this.findOne(id);
    });
  }
}