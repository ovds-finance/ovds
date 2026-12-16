import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateDisbursementDto } from '../dto/ngo.dto';
import Decimal from 'decimal.js';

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