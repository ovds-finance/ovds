import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';

@Injectable()
export class PosShiftService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(filters: { terminalId?: string; cashierId?: string; status?: string } = {}) {
    const where: any = {};
    if (filters.terminalId) where.terminalId = filters.terminalId;
    if (filters.cashierId) where.cashierId = filters.cashierId;
    if (filters.status) where.status = filters.status;

    return this.prisma.posShift.findMany({
      where,
      include: { terminal: true, cashier: true },
      orderBy: { openedAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const shift = await this.prisma.posShift.findUnique({
      where: { id },
      include: { terminal: true, cashier: true },
    });
    if (!shift) throw new NotFoundException(`POS shift ${id} not found`);
    return shift;
  }
}