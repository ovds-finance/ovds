import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateGrantAgreementDto } from '../dto/ngo.dto';
import Decimal from 'decimal.js';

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