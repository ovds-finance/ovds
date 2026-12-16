import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateWorkOrderDto, StartWorkOrderDto, IssueMaterialsDto, RecordLaborDto, CompleteWorkOrderDto } from '../dto/work-order.dto';
import Decimal from 'decimal.js';

@Injectable()
export class WorkOrderService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateWorkOrderDto) {
    const [bom, workCenter] = await Promise.all([
      this.prisma.billOfMaterials.findUnique({ where: { id: dto.bomId }, include: { product: true } }),
      this.prisma.workCenter.findUnique({ where: { id: dto.workCenterId } }),
    ]);

    if (!bom) throw new NotFoundException(`BOM ${dto.bomId} not found`);
    if (!bom.isActive) throw new BadRequestException('BOM is not active');
    if (!workCenter) throw new NotFoundException(`Work center ${dto.workCenterId} not found`);
    if (!workCenter.isActive) throw new BadRequestException('Work center is not active');

    const plannedCost = await this.calculatePlannedCost(bom, dto.plannedQuantity);

    return this.prisma.workOrder.create({
      data: {
        tenantId: bom.tenantId,
        companyId: bom.companyId,
        bomId: dto.bomId,
        workCenterId: dto.workCenterId,
        plannedQuantity: new Decimal(dto.plannedQuantity),
        plannedCost,
        status: 'PLANNED',
        reference: dto.reference,
      },
    });
  }

  private async calculatePlannedCost(bom: any, quantity: number) {
    const qty = new Decimal(quantity);
    let totalCost = new Decimal(0);

    for (const component of bom.components) {
      const componentQty = qty.mul(component.quantity);
      const adjustedQty = componentQty.mul(
        new Decimal(1).plus(new Decimal(component.scrapRatePct).div(100))
      );
      totalCost = totalCost.plus(adjustedQty.mul(component.standardCost));
    }

    return totalCost;
  }

  async findAll(filters: { status?: string; bomId?: string; workCenterId?: string } = {}) {
    const where: any = {};
    if (filters.status) where.status = filters.status;
    if (filters.bomId) where.bomId = filters.bomId;
    if (filters.workCenterId) where.workCenterId = filters.workCenterId;

    return this.prisma.workOrder.findMany({
      where,
      include: { bom: { include: { product: true } }, workCenter: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const wo = await this.prisma.workOrder.findUnique({
      where: { id },
      include: { bom: { include: { product: true, components: { include: { item: true } } } }, workCenter: true },
    });
    if (!wo) {
      throw new NotFoundException(`Work order ${id} not found`);
    }
    return wo;
  }

  async start(id: string, dto: StartWorkOrderDto) {
    return this.prisma.workOrder.update({
      where: { id },
      data: { status: 'IN_PROGRESS', startedAt: new Date(), startedBy: dto.startedBy },
    });
  }

  async issueMaterials(id: string, dto: IssueMaterialsDto) {
    const wo = await this.findOne(id);
    if (wo.status !== 'IN_PROGRESS') {
      throw new BadRequestException('Work order must be IN_PROGRESS to issue materials');
    }

    return this.prisma.$transaction(async (tx) => {
      const issuedItems = await Promise.all(dto.lines.map(async (line) => {
        const item = await tx.item.findUnique({ where: { id: line.itemId } });
        if (!item) throw new NotFoundException(`Item ${line.itemId} not found`);

        // Create production run for material issue
        return tx.productionRun.create({
          data: {
            tenantId: wo.tenantId,
            companyId: wo.companyId,
            workOrderId: wo.id,
            workCenterId: wo.workCenterId,
            itemId: line.itemId,
            quantity: new Decimal(line.quantity),
            actualCost: new Decimal(line.actualCost ?? 0),
            status: 'MATERIALS_ISSUED',
            posted: false,
          },
        });
      }));

      return { workOrderId: id, issuedItems };
    });
  }

  async recordLabor(id: string, dto: RecordLaborDto) {
    const wo = await this.findOne(id);
    if (wo.status !== 'IN_PROGRESS') {
      throw new BadRequestException('Work order must be IN_PROGRESS to record labor');
    }

    return this.prisma.productionRun.create({
      data: {
        tenantId: wo.tenantId,
        companyId: wo.companyId,
        workOrderId: wo.id,
        workCenterId: wo.workCenterId,
        employeeId: dto.employeeId,
        quantity: new Decimal(dto.hours), // hours
        actualCost: new Decimal(dto.actualRate ?? 0),
        status: 'LABOR_RECORDED',
        posted: false,
      },
    });
  }

  async complete(id: string, dto: CompleteWorkOrderDto) {
    const wo = await this.findOne(id);
    if (wo.status !== 'IN_PROGRESS') {
      throw new BadRequestException('Work order must be IN_PROGRESS to complete');
    }

    const completedQty = new Decimal(dto.completedQuantity);
    if (completedQty.gt(wo.plannedQuantity)) {
      throw new BadRequestException('Completed quantity exceeds planned quantity');
    }

    // Calculate actual cost from production runs
    const runs = await this.prisma.productionRun.findMany({
      where: { workOrderId: id },
    });

    const actualCost = runs.reduce((sum, r) => sum.plus(r.actualCost), new Decimal(0));
    const variance = actualCost.minus(wo.plannedCost);

    return this.prisma.$transaction(async (tx) => {
      await tx.workOrder.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          completedQuantity: completedQty,
          actualCost,
          completedAt: new Date(),
        },
      });

      // Create production run for completion
      await tx.productionRun.create({
        data: {
          tenantId: wo.tenantId,
          companyId: wo.companyId,
          workOrderId: wo.id,
          workCenterId: wo.workCenterId,
          itemId: wo.bom.productId,
          quantity: completedQty,
          actualCost: new Decimal(0),
          status: 'COMPLETED',
          posted: false,
        },
      });

      return this.findOne(id);
    });
  }
}