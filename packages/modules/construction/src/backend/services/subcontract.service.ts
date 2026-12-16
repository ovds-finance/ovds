import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateSubcontractDto } from '../dto/construction.dto';
import Decimal from 'decimal.js';

@Injectable()
export class SubcontractService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateSubcontractDto) {
    const contract = await this.prisma.constructionContract.findUnique({ where: { id: dto.contractId } });
    if (!contract) throw new NotFoundException(`Contract ${dto.contractId} not found`);

    const subcontractor = await this.prisma.party.findUnique({ where: { id: dto.subcontractorId } });
    if (!subcontractor) throw new NotFoundException(`Subcontractor ${dto.subcontractorId} not found`);

    return this.prisma.subcontract.create({
      data: {
        tenantId: contract.tenantId,
        companyId: contract.companyId,
        contractId: dto.contractId,
        subcontractNo: dto.subcontractNo,
        subcontractorId: dto.subcontractorId,
        contractValue: new Decimal(dto.contractValue),
        retentionPct: new Decimal(dto.retentionPct ?? contract.retentionPct),
        status: 'ACTIVE',
      },
    });
  }

  async findAll(contractId?: string) {
    const where: any = {};
    if (contractId) where.contractId = contractId;

    return this.prisma.subcontract.findMany({
      where,
      include: { contract: true, subcontractor: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const subcontract = await this.prisma.subcontract.findUnique({
      where: { id },
      include: { contract: true, subcontractor: true },
    });
    if (!subcontract) throw new NotFoundException(`Subcontract ${id} not found`);
    return subcontract;
  }
}