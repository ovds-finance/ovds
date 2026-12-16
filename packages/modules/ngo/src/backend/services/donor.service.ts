import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateDonorDto } from '../dto/ngo.dto';
import Decimal from 'decimal.js';

@Injectable()
export class DonorService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateDonorDto) {
    return this.prisma.donor.create({
      data: {
        name: dto.name,
        tin: dto.tin,
        type: dto.type,
        contactPerson: dto.contactPerson,
        email: dto.email,
        phone: dto.phone,
      },
    });
  }

  async findAll(type?: string) {
    const where: any = {};
    if (type) where.type = type;

    return this.prisma.donor.findMany({
      where,
      include: { grantAgreements: true },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const donor = await this.prisma.donor.findUnique({
      where: { id },
      include: { grantAgreements: true },
    });
    if (!donor) {
      throw new NotFoundException(`Donor ${id} not found`);
    }
    return donor;
  }
}

import { CreateGrantAgreementDto } from '../dto/ngo.dto';

@Injectable()
export class GrantAgreementService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateGrantAgreementDto) {
    const donor = await this.prisma.donor.findUnique({ where: { id: dto.donorId } });
    if (!donor) throw new NotFoundException(`Donor ${dto.donorId} not found`);

    return this.prisma.grantAgreement.create({
      data: {
        tenantId: donor.tenantId,
        companyId: donor.companyId,
        donorId: dto.donorId,
        agreementNo: dto.agreementNo,
        title: dto.title,
        totalAmount: new Decimal(dto.totalAmount),
        currency: dto.currency,
        startDate: dto.startDate,
        endDate: dto.endDate,
        description: dto.description,
        status: 'ACTIVE',
      },
    });
  }

  async findAll(filters: { donorId?: string; status?: string } = {}) {
    const where: any = {};
    if (filters.donorId) where.donorId = filters.donorId;
    if (filters.status) where.status = filters.status;

    return this.prisma.grantAgreement.findMany({
      where,
      include: { donor: true, budgets: true, disbursements: true },
      orderBy: { startDate: 'desc' },
    });
  }

  async findOne(id: string) {
    const agreement = await this.prisma.grantAgreement.findUnique({
      where: { id },
      include: { donor: true, budgets: true, disbursements: true },
    });
    if (!agreement) throw new NotFoundException(`Grant agreement ${id} not found`);
    return agreement;
  }
}

import { CreateGrantBudgetDto } from '../dto/ngo.dto';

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

import { CreateDisbursementDto } from '../dto/ngo.dto';

@Injectable()
export class DonorDisbursementService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateDisbursementDto) {
    const agreement = await this.prisma.grantAgreement.findUnique({ where: { id: dto.grantAgreementId } });
    if (!agreement) throw new NotFoundException(`Grant agreement ${dto.grantAgreementId} not found`);

    return this.prisma.donorDisbursement.create({
      data: {
        tenantId: agreement.tenantId,
        companyId: agreement.companyId,
        grantAgreementId: dto.grantAgreementId,
        amount: new Decimal(dto.amount),
        disbursementDate: new Date(dto.disbursementDate),
        reference: dto.reference,
        status: 'RECEIVED',
      },
    });
  }

  async findAll(grantAgreementId?: string) {
    const where: any = {};
    if (grantAgreementId) where.grantAgreementId = grantAgreementId;

    return this.prisma.donorDisbursement.findMany({
      where,
      include: { grantAgreement: true },
      orderBy: { disbursementDate: 'desc' },
    });
  }
}

import { CreateCostAllocationDto } from '../dto/ngo.dto';

@Injectable()
export class CostAllocationService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCostAllocationDto) {
    const agreement = await this.prisma.grantAgreement.findUnique({ where: { id: dto.grantAgreementId } });
    if (!agreement) throw new NotFoundException(`Grant agreement ${dto.grantAgreementId} not found`);

    const totalLines = dto.lines.reduce((sum, l) => sum + l.amount, 0);
    if (totalLines !== dto.amount) {
      throw new Error('Allocation lines must sum to total amount');
    }

    return this.prisma.$transaction(async (tx) => {
      const allocation = await tx.costAllocationRule.create({
        data: {
          tenantId: agreement.tenantId,
          companyId: agreement.companyId,
          grantAgreementId: dto.grantAgreementId,
          programCode: dto.programCode,
          allocationMethod: 'DIRECT',
          lines: {
            create: dto.lines.map(l => ({
              expenseCategory: l.expenseCategory,
              accountCode: l.accountCode,
              percentage: new Decimal(l.amount).div(dto.amount).mul(100),
            })),
          },
        },
      });

      return allocation;
    });
  }

  async findAll(grantAgreementId?: string) {
    const where: any = {};
    if (grantAgreementId) where.grantAgreementId = grantAgreementId;

    return this.prisma.costAllocationRule.findMany({
      where,
      include: { lines: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}