import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreatePosTerminalDto, OpenPosShiftDto, ClosePosShiftDto } from '../dto/commercial.dto';
import Decimal from 'decimal.js';

@Injectable()
export class PosTerminalService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreatePosTerminalDto) {
    return this.prisma.posTerminal.create({
      data: {
        terminalCode: dto.terminalCode,
        location: dto.location,
        assignedCashierId: dto.assignedCashierId,
        status: 'ACTIVE',
      },
    });
  }

  async findAll() {
    return this.prisma.posTerminal.findMany({
      include: { shifts: true, assignedCashier: true },
      orderBy: { terminalCode: 'asc' },
    });
  }

  async findOne(id: string) {
    const terminal = await this.prisma.posTerminal.findUnique({
      where: { id },
      include: { shifts: true, assignedCashier: true },
    });
    if (!terminal) throw new NotFoundException(`POS terminal ${id} not found`);
    return terminal;
  }

  async openShift(id: string, dto: OpenPosShiftDto) {
    const terminal = await this.findOne(id);
    if (terminal.status !== 'ACTIVE') throw new BadRequestException('Terminal is not active');

    const activeShift = await this.prisma.posShift.findFirst({
      where: { terminalId: id, status: 'OPEN' },
    });
    if (activeShift) throw new BadRequestException('Terminal already has an open shift');

    return this.prisma.posShift.create({
      data: {
        terminalId: id,
        cashierId: dto.cashierId,
        openingFloat: new Decimal(dto.openingFloat),
        status: 'OPEN',
        openedAt: new Date(),
      },
    });
  }

  async closeShift(id: string, shiftId: string, dto: ClosePosShiftDto) {
    const shift = await this.prisma.posShift.findUnique({ where: { id: shiftId } });
    if (!shift) throw new NotFoundException(`Shift ${shiftId} not found`);
    if (shift.terminalId !== id) throw new BadRequestException('Shift does not belong to this terminal');
    if (shift.status !== 'OPEN') throw new BadRequestException('Shift is not open');

    const closingFloat = new Decimal(dto.closingFloat);
    const expectedCash = shift.openingFloat.plus(shift.totalSales ?? 0).minus(shift.totalRefunds ?? 0);
    const variance = closingFloat.minus(expectedCash);

    return this.prisma.posShift.update({
      where: { id: shiftId },
      data: {
        closingFloat,
        actualCashCount: new Decimal(dto.actualCashCount ?? 0),
        variance,
        status: 'CLOSED',
        closedAt: new Date(),
      },
    });
  }
}