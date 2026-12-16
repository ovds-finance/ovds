import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateVoucherDto, ApproveVoucherDto, PayVoucherDto } from '../dto/gov-voucher.dto';
import Decimal from 'decimal.js';

@Injectable()
export class GovVoucherService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateVoucherDto) {
    const budgetVote = await this.prisma.budgetVote.findUnique({
      where: { id: dto.budgetVoteId },
    });
    if (!budgetVote) {
      throw new NotFoundException(`Budget vote ${dto.budgetVoteId} not found`);
    }

    const whtAmount = new Decimal(dto.whtAmount ?? 0);
    const grossAmount = new Decimal(dto.grossAmount);
    const netPayable = new Decimal(dto.netPayable);

    if (grossAmount.minus(whtAmount).toFixed(2) !== netPayable.toFixed(2)) {
      throw new BadRequestException('Net payable must equal gross amount minus WHT');
    }

    // Generate voucher number
    const count = await this.prisma.govPaymentVoucher.count({
      where: { companyId: budgetVote.companyId },
    });
    const voucherNo = `PV-${budgetVote.companyId.slice(0, 8)}-${String(count + 1).padStart(6, '0')}`;

    return this.prisma.$transaction(async (tx) => {
      const voucher = await tx.govPaymentVoucher.create({
        data: {
          tenantId: budgetVote.tenantId,
          companyId: budgetVote.companyId,
          voucherNo,
          budgetVoteId: dto.budgetVoteId,
          encumbranceId: dto.encumbranceId,
          payeeName: dto.payeeName,
          payeeTin: dto.payeeTin,
          grossAmount,
          whtAmount,
          netPayable,
          approvalStage: 'PREPARED',
        },
      });

      // If encumbrance provided, validate it's open and belongs to same budget vote
      if (dto.encumbranceId) {
        const encumbrance = await tx.encumbrance.findUnique({
          where: { id: dto.encumbranceId },
        });
        if (!encumbrance || encumbrance.budgetVoteId !== dto.budgetVoteId) {
          throw new BadRequestException('Invalid encumbrance for this budget vote');
        }
        if (encumbrance.status !== 'OPEN' && encumbrance.status !== 'PARTIAL') {
          throw new BadRequestException('Encumbrance must be OPEN or PARTIAL');
        }
      }

      return voucher;
    });
  }

  async findAll(filters: { budgetVoteId?: string; approvalStage?: string } = {}) {
    const where: any = {};
    if (filters.budgetVoteId) where.budgetVoteId = filters.budgetVoteId;
    if (filters.approvalStage) where.approvalStage = filters.approvalStage;

    return this.prisma.govPaymentVoucher.findMany({
      where,
      include: { budgetVote: { include: { fund: true } }, encumbrance: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const voucher = await this.prisma.govPaymentVoucher.findUnique({
      where: { id },
      include: { budgetVote: { include: { fund: true } }, encumbrance: true },
    });
    if (!voucher) {
      throw new NotFoundException(`Voucher ${id} not found`);
    }
    return voucher;
  }

  async examine(id: string) {
    return this.prisma.govPaymentVoucher.update({
      where: { id },
      data: { approvalStage: 'EXAMINED' },
    });
  }

  async approve(id: string, dto: ApproveVoucherDto) {
    return this.prisma.govPaymentVoucher.update({
      where: { id },
      data: { approvalStage: 'APPROVED' },
    });
  }

  async pay(id: string, dto: PayVoucherDto) {
    const voucher = await this.prisma.govPaymentVoucher.findUnique({
      where: { id },
      include: { budgetVote: true, encumbrance: true },
    });
    if (!voucher) {
      throw new NotFoundException(`Voucher ${id} not found`);
    }

    if (voucher.approvalStage !== 'APPROVED') {
      throw new BadRequestException('Voucher must be APPROVED before payment');
    }

    return this.prisma.$transaction(async (tx) => {
      // If linked to encumbrance, liquidate it
      if (voucher.encumbranceId) {
        const encumbrance = await tx.encumbrance.findUnique({
          where: { id: voucher.encumbranceId },
        });
        if (encumbrance) {
          const remaining = new Decimal(encumbrance.encumberedAmount).minus(encumbrance.liquidatedAmount);
          await tx.encumbrance.update({
            where: { id: voucher.encumbranceId },
            data: {
              liquidatedAmount: { increment: voucher.netPayable },
              status: remaining.lte(voucher.netPayable) ? 'LIQUIDATED' : 'PARTIAL',
            },
          });
        }
      }

      // Update budget vote
      await tx.budgetVote.update({
        where: { id: voucher.budgetVoteId },
        data: {
          expendedAmount: { increment: voucher.netPayable },
        },
      });

      // Update voucher
      return tx.govPaymentVoucher.update({
        where: { id },
        data: { approvalStage: 'PAID' },
      });
    });
  }
}