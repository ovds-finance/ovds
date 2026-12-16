import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@ovds/database';
import { CreateBOMDto, ExplodeBOMDto, CompareBOMDto } from '../dto/bom.dto';
import Decimal from 'decimal.js';

@Injectable()
export class BOMService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateBOMDto) {
    const product = await this.prisma.item.findUnique({ where: { id: dto.productId } });
    if (!product) {
      throw new NotFoundException(`Product ${dto.productId} not found`);
    }

    // Check for existing active BOM for this product
    const existing = await this.prisma.billOfMaterials.findFirst({
      where: { productId: dto.productId, isActive: true },
    });
    if (existing && dto.isActive !== false) {
      throw new BadRequestException('An active BOM already exists for this product');
    }

    return this.prisma.$transaction(async (tx) => {
      const bom = await tx.billOfMaterials.create({
        data: {
          tenantId: product.tenantId,
          companyId: product.companyId,
          productId: dto.productId,
          version: dto.version,
          isActive: dto.isActive ?? true,
          components: {
            create: dto.components.map((c) => ({
              itemId: c.itemId,
              quantity: new Decimal(c.quantity),
              unitOfMeasure: c.unitOfMeasure,
              scrapRatePct: new Decimal(c.scrapRatePct ?? 0),
              standardCost: new Decimal(c.standardCost ?? 0),
            })),
          },
        },
        include: { components: true },
      });

      return bom;
    });
  }

  async findAll(filters: { productId?: string; isActive?: boolean } = {}) {
    const where: any = {};
    if (filters.productId) where.productId = filters.productId;
    if (filters.isActive !== undefined) where.isActive = filters.isActive;

    return this.prisma.billOfMaterials.findMany({
      where,
      include: { product: true, components: { include: { item: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const bom = await this.prisma.billOfMaterials.findUnique({
      where: { id },
      include: { product: true, components: { include: { item: true } } },
    });
    if (!bom) {
      throw new NotFoundException(`BOM ${id} not found`);
    }
    return bom;
  }

  async explode(id: string, quantity: number) {
    const bom = await this.findOne(id);
    const qty = new Decimal(quantity);

    const exploded: any[] = [];

    const explodeComponent = async (component: any, parentQty: Decimal, level: number): Promise<void> => {
      const componentQty = parentQty.mul(component.quantity);
      const adjustedQty = componentQty.mul(
        new Decimal(1).plus(new Decimal(component.scrapRatePct).div(100))
      );

      exploded.push({
        level,
        itemId: component.itemId,
        itemCode: component.item?.sku,
        itemName: component.item?.name,
        requiredQuantity: adjustedQty.toFixed(4),
        baseQuantity: componentQty.toFixed(4),
        unitOfMeasure: component.unitOfMeasure,
        scrapRatePct: component.scrapRatePct.toFixed(2),
        standardCost: component.standardCost.toFixed(4),
        extendedCost: adjustedQty.mul(component.standardCost).toFixed(4),
      });

      // Check for sub-BOMs
      const subBOM = await this.prisma.billOfMaterials.findFirst({
        where: { productId: component.itemId, isActive: true },
        include: { components: { include: { item: true } } },
      });

      if (subBOM) {
        for (const subComponent of subBOM.components) {
          await explodeComponent(subComponent, adjustedQty, level + 1);
        }
      }
    };

    for (const component of bom.components) {
      await explodeComponent(component, qty, 0);
    }

    const totalCost = exploded.reduce((sum, c) => sum.plus(c.extendedCost), new Decimal(0));

    return {
      bomId: bom.id,
      productId: bom.productId,
      productCode: bom.product.sku,
      productName: bom.product.name,
      baseQuantity: qty.toFixed(4),
      components: exploded,
      totalStandardCost: totalCost.toFixed(4),
    };
  }

  async compare(id: string, compareWithId: string) {
    const [bom1, bom2] = await Promise.all([this.findOne(id), this.findOne(compareWithId)]);

    type ComponentWithItem = (typeof bom1.components)[number] & { item?: { sku: string; name: string } | null };
    const comp1Map = new Map<string, ComponentWithItem>(bom1.components.map((c) => [c.itemId, c] as const) as [string, ComponentWithItem][]);
    const comp2Map = new Map<string, ComponentWithItem>(bom2.components.map((c) => [c.itemId, c] as const) as [string, ComponentWithItem][]);

    const allItemIds = new Set([...comp1Map.keys(), ...comp2Map.keys()]);

    const comparison = Array.from(allItemIds).map((itemId) => {
      const c1 = comp1Map.get(itemId);
      const c2 = comp2Map.get(itemId);
      return {
        itemId,
        itemCode: c1?.item?.sku || c2?.item?.sku,
        itemName: c1?.item?.name || c2?.item?.name,
        qtyVersion1: c1 ? c1.quantity.toFixed(4) : '0',
        qtyVersion2: c2 ? c2.quantity.toFixed(4) : '0',
        costVersion1: c1 ? c1.standardCost.toFixed(4) : '0',
        costVersion2: c2 ? c2.standardCost.toFixed(4) : '0',
        status: !c1 ? 'ADDED' : !c2 ? 'REMOVED' : 
          c1.quantity.equals(c2.quantity) && c1.standardCost.equals(c2.standardCost) ? 'UNCHANGED' : 'MODIFIED',
      };
    });

    return {
      version1: { id: bom1.id, version: bom1.version },
      version2: { id: bom2.id, version: bom2.version },
      comparison,
    };
  }
}