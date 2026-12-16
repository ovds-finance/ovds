import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateBudgetDto, UpdateBudgetDto, BudgetAvailabilityDto } from '../dto/gov-budget.dto';
import Decimal from 'decimal.js';

@Injectable()
export class GovBudgetService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateBudgetDto) {
    const fund = await this.prisma.govFund.findUnique({
      where: { id: dto.fundId },
    });
    if (!fund) {
      throw new NotFoundException(`Fund ${dto.fundId} not found`);
    }

    const budgetVotes = await this.prisma.$transaction(async (tx) => {
      const created: any[] = [];
      for (const line of dto.lines) {
        const vote = await tx.budgetVote.create({
          data: {
            tenantId: fund.tenantId,
            companyId: fund.companyId,
            fundId: dto.fundId,
            programCode: line.programCode,
            subProgramCode: line.subProgramCode,
            activityCode: line.activityCode,
            accountCode: line.accountCode,
            approvedAmount: new Decimal(line.approvedAmount),
            revisedAmount: new Decimal(line.revisedAmount ?? line.approvedAmount),
            committedAmount: new Decimal(0),
            expendedAmount: new Decimal(0),
          },
        });
        created.push(vote);
      }
      return created;
    });

    return budgetVotes;
  }

  async findAll(filters: { fundId?: string; fiscalYear?: number } = {}) {
    const where: any = {};
    if (filters.fundId) where.fundId = filters.fundId;
    if (filters.fiscalYear) where.fiscalYear = filters.fiscalYear;

    return this.prisma.budgetVote.findMany({
      where,
      include: { fund: true, encumbrances: true },
      orderBy: [{ programCode: 'asc' }, { subProgramCode: 'asc' }, { activityCode: 'asc' }],
    });
  }

  async findOne(id: string) {
    const vote = await this.prisma.budgetVote.findUnique({
      where: { id },
      include: { fund: true, encumbrances: true },
    });
    if (!vote) {
      throw new NotFoundException(`Budget vote ${id} not found`);
    }
    return vote;
  }

  async virement(id: string, dto: UpdateBudgetDto) {
    const sourceVote = await this.prisma.budgetVote.findUnique({ where: { id } });
    if (!sourceVote) {
      throw new NotFoundException(`Source budget vote ${id} not found`);
    }

    if (!dto.targetBudgetVoteId || !dto.transferAmount) {
      throw new BadRequestException('targetBudgetVoteId and transferAmount are required for virement');
    }

    const targetVote = await this.prisma.budgetVote.findUnique({ where: { id: dto.targetBudgetVoteId } });
    if (!targetVote) {
      throw new NotFoundException(`Target budget vote ${dto.targetBudgetVoteId} not found`);
    }

    const amount = new Decimal(dto.transferAmount);
    const available = new Decimal(sourceVote.revisedAmount)
      .minus(sourceVote.committedAmount)
      .minus(sourceVote.expendedAmount);

    if (amount.gt(available)) {
      throw new BadRequestException(`Insufficient budget for virement. Available: ${available.toFixed(2)}`);
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.budgetVote.update({
        where: { id },
        data: { revisedAmount: { decrement: amount } },
      });

      await tx.budgetVote.update({
        where: { id: dto.targetBudgetVoteId },
        data: { revisedAmount: { increment: amount } },
      });

      return { source: id, target: dto.targetBudgetVoteId, amount: amount.toFixed(2) };
    });
  }

  async checkAvailability(budgetVoteId: string) {
    const vote = await this.prisma.budgetVote.findUnique({
      where: { id: budgetVoteId },
    });
    if (!vote) {
      throw new NotFoundException(`Budget vote ${budgetVoteId} not found`);
    }

    const available = new Decimal(vote.revisedAmount)
      .minus(vote.committedAmount)
      .minus(vote.expendedAmount);

    return {
      budgetVoteId: vote.id,
      approvedAmount: vote.approvedAmount.toFixed(2),
      revisedAmount: vote.revisedAmount.toFixed(2),
      committedAmount: vote.committedAmount.toFixed(2),
      expendedAmount: vote.expendedAmount.toFixed(2),
      available: available.toFixed(2),
    };
  }
}