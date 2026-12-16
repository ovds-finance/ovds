import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { RunCostRollupDto } from '../dto/cost-rollup.dto';
import Decimal from 'decimal.js';

@Injectable()
export class CostRollupService {
  constructor(private readonly prisma: PrismaService) {}

  async run(dto: RunCostRollupDto) {
    const product = await this.prisma.item.findUnique({ where: { id: dto.productId } });
    if (!product) {
      throw new NotFoundException(`Product ${dto.productId} not found`);
    }

    let bom;
    if (dto.bomId) {
      bom = await this.prisma.billOfMaterials.findUnique({
        where: { id: dto.bomId },
        include: { components: { include: { item: true } } },
      });
    } else {
      bom = await this.prisma.billOfMaterials.findFirst({
        where: { productId: dto.productId, isActive: true },
        include: { components: { include: { item: true } } },
      });
    }

    if (!bom) {
      throw new NotFoundException('No active BOM found for this product');
    }

    const rollupDate = new Date(dto.rollupDate);

    // Recursively calculate costs
    const result = await this.rollupBOM(bom, new Decimal(1), rollupDate, dto.includeVariance ?? true);

    // Save cost rollup record
    const costRollup = await this.prisma.costRollup.create({
      data: {
        tenantId: product.tenantId,
        companyId: product.companyId,
        productId: dto.productId,
        bomId: bom.id,
        rollupDate,
        materialCost: result.materialCost,
        laborCost: result.laborCost,
        overheadCost: result.overheadCost,
        totalStandardCost: result.totalStandardCost,
        varianceData: result.varianceData,
      },
    });

    return costRollup;
  }

  private async rollupBOM(bom: any, quantity: Decimal, rollupDate: Date, includeVariance: boolean) {
    let materialCost = new Decimal(0);
    let laborCost = new Decimal(0);
    let overheadCost = new Decimal(0);
    const varianceData: any = {};

    for (const component of bom.components) {
      const componentQty = quantity.mul(component.quantity);
      const adjustedQty = componentQty.mul(
        new Decimal(1).plus(new Decimal(component.scrapRatePct).div(100))
      );

      const item = component.item;
      const stdCost = new Decimal(component.standardCost).gt(0) 
        ? new Decimal(component.standardCost) 
        : item.standardCost;

      materialCost = materialCost.plus(adjustedQty.mul(stdCost));

      // Check for sub-BOM
      const subBOM = await this.prisma.billOfMaterials.findFirst({
        where: { productId: item.id, isActive: true },
        include: { components: { include: { item: true } } },
      });

      if (subBOM) {
        const subResult = await this.rollupBOM(subBOM, adjustedQty, rollupDate, includeVariance);
        materialCost = materialCost.plus(subResult.materialCost);
        laborCost = laborCost.plus(subResult.laborCost);
        overheadCost = overheadCost.plus(subResult.overheadCost);
      } else {
        // Get actual costs from recent production
        if (includeVariance) {
          const recentRuns = await this.prisma.productionRun.findMany({
            where: {
              itemId: item.id,
              status: { in: ['MATERIALS_ISSUED', 'COMPLETED'] },
              createdAt: { gte: new Date(rollupDate.getTime() - 90 * 24 * 60 * 60 * 1000) }, // Last 90 days
            },
          });

          const actualMaterialCost = recentRuns
            .filter(r => r.status === 'MATERIALS_ISSUED')
            .reduce((sum, r) => sum.plus(r.actualCost.gt(0) ? r.actualCost : r.item.standardCost.mul(r.quantity)), new Decimal(0));

          const actualLaborCost = recentRuns
            .filter(r => r.status === 'LABOR_RECORDED')
            .reduce((sum, r) => sum.plus(r.actualCost.mul(r.quantity)), new Decimal(0));

          const expectedMaterialCost = adjustedQty.mul(stdCost);
          const expectedLaborCost = new Decimal(0); // Would need routing for labor

          varianceData[item.id] = {
            itemCode: item.code,
            itemName: item.name,
            expectedMaterialCost: expectedMaterialCost.toFixed(2),
            actualMaterialCost: actualMaterialCost.toFixed(2),
            materialVariance: actualMaterialCost.minus(expectedMaterialCost).toFixed(2),
          };
        }
      }
    }

    // Add overhead from work centers (simplified - would use routing in practice)
    // For now, just return the calculated costs
    const totalStandardCost = materialCost.plus(laborCost).plus(overheadCost);

    return {
      materialCost,
      laborCost,
      overheadCost,
      totalStandardCost,
      varianceData,
    };
  }

  async history(productId: string) {
    return this.prisma.costRollup.findMany({
      where: { productId },
      include: { bom: true },
      orderBy: { rollupDate: 'desc' },
    });
  }

  async findOne(id: string) {
    const rollup = await this.prisma.costRollup.findUnique({
      where: { id },
      include: { product: true, bom: true },
    });
    if (!rollup) {
      throw new NotFoundException(`Cost rollup ${id} not found`);
    }
    return rollup;
  }
}