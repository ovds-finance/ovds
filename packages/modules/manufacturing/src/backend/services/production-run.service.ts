import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { PostProductionRunDto } from '../dto/production-run.dto';
import Decimal from 'decimal.js';

@Injectable()
export class ProductionRunService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(filters: { workOrderId?: string; status?: string; posted?: boolean } = {}) {
    const where: any = {};
    if (filters.workOrderId) where.workOrderId = filters.workOrderId;
    if (filters.status) where.status = filters.status;
    if (filters.posted !== undefined) where.posted = filters.posted;

    return this.prisma.productionRun.findMany({
      where,
      include: { workOrder: { include: { bom: { include: { product: true } } } }, workCenter: true, item: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const run = await this.prisma.productionRun.findUnique({
      where: { id },
      include: { workOrder: { include: { bom: { include: { product: true, components: { include: { item: true } } } } } }, workCenter: true, item: true },
    });
    if (!run) {
      throw new NotFoundException(`Production run ${id} not found`);
    }
    return run;
  }

  async post(id: string, dto: PostProductionRunDto) {
    const run = await this.findOne(id);
    if (run.posted) {
      throw new BadRequestException('Production run already posted');
    }

    const postingDate = new Date(dto.postingDate);
    const wo = run.workOrder;
    const bom = wo.bom;

    return this.prisma.$transaction(async (tx) => {
      const journalLines: any[] = [];

      // Material issues
      const materialIssues = await tx.productionRun.findMany({
        where: { workOrderId: wo.id, status: 'MATERIALS_ISSUED' },
        include: { item: true },
      });

      for (const issue of materialIssues) {
        const cost = issue.actualCost.gt(0) ? issue.actualCost : issue.item.standardCost;
        const amount = issue.quantity.mul(cost);

        journalLines.push({
          accountCode: '1410', // Raw Materials Inventory
          debit: '0',
          credit: amount.toFixed(2),
          description: `Material issue: ${issue.item.name}`,
          subLedgerType: 'MANUFACTURING',
          subLedgerRefId: issue.id,
        });

        journalLines.push({
          accountCode: '1420', // WIP Inventory
          debit: amount.toFixed(2),
          credit: '0',
          description: `Material issue: ${issue.item.name}`,
          subLedgerType: 'MANUFACTURING',
          subLedgerRefId: issue.id,
        });
      }

      // Labor
      const laborRuns = await tx.productionRun.findMany({
        where: { workOrderId: wo.id, status: 'LABOR_RECORDED' },
      });

      for (const labor of laborRuns) {
        const amount = labor.quantity.mul(labor.actualCost);

        journalLines.push({
          accountCode: '5110', // Direct Labor
          debit: '0',
          credit: amount.toFixed(2),
          description: `Direct labor`,
          subLedgerType: 'MANUFACTURING',
          subLedgerRefId: labor.id,
        });

        journalLines.push({
          accountCode: '1420', // WIP Inventory
          debit: amount.toFixed(2),
          credit: '0',
          description: `Direct labor`,
          subLedgerType: 'MANUFACTURING',
          subLedgerRefId: labor.id,
        });
      }

      // Overhead allocation
      const overheadAmount = wo.workCenter.overheadRatePerHour.mul(wo.actualHours ?? 0);
      if (overheadAmount.gt(0)) {
        journalLines.push({
          accountCode: '5120', // Manufacturing Overhead
          debit: '0',
          credit: overheadAmount.toFixed(2),
          description: `Overhead allocation`,
          subLedgerType: 'MANUFACTURING',
          subLedgerRefId: wo.id,
        });

        journalLines.push({
          accountCode: '1420', // WIP Inventory
          debit: overheadAmount.toFixed(2),
          credit: '0',
          description: `Overhead allocation`,
          subLedgerType: 'MANUFACTURING',
          subLedgerRefId: wo.id,
        });
      }

      // Completion - move from WIP to Finished Goods
      if (run.status === 'COMPLETED' && run.quantity.gt(0)) {
        const unitCost = wo.actualCost.div(wo.completedQuantity);
        const amount = run.quantity.mul(unitCost);

        journalLines.push({
          accountCode: '1420', // WIP Inventory
          debit: '0',
          credit: amount.toFixed(2),
          description: `Production completion: ${run.item.name}`,
          subLedgerType: 'MANUFACTURING',
          subLedgerRefId: run.id,
        });

        journalLines.push({
          accountCode: '1430', // Finished Goods Inventory
          debit: amount.toFixed(2),
          credit: '0',
          description: `Production completion: ${run.item.name}`,
          subLedgerType: 'MANUFACTURING',
          subLedgerRefId: run.id,
        });
      }

      // Create journal entry
      const journalEntry = await tx.journalEntry.create({
        data: {
          tenantId: wo.tenantId,
          companyId: wo.companyId,
          entryDate: postingDate,
          description: dto.description || `Production posting for WO ${wo.id}`,
          sourceModule: 'MANUFACTURING',
          sourceDocumentId: wo.id,
          sourceSector: 'manufacturing',
          status: 'POSTED',
          lines: { create: journalLines },
        },
      });

      // Mark runs as posted
      await tx.productionRun.updateMany({
        where: { workOrderId: wo.id, posted: false },
        data: { posted: true, journalEntryId: journalEntry.id },
      });

      return { journalEntryId: journalEntry.id, linesPosted: journalLines.length };
    });
  }
}