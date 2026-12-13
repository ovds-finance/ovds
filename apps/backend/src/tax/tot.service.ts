import { Injectable, NotFoundException } from '@nestjs/common';
import { ETH_TAX } from '@ovds/shared';
import { calculateTot, Decimal } from '@ovds/tax-engine';

import { PrismaService } from '../common/prisma.service';

export interface TotFilingView {
  id: string;
  companyId: string;
  period: string;
  goodsAmount: string;
  servicesAmount: string;
  totGoods: string;
  totServices: string;
  totalTot: string;
  status: string;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** TOT (Turnover Tax) management extracted from TaxService. */
@Injectable()
export class TotService {
  constructor(private readonly prisma: PrismaService) {}

  async getTotSettings(companyId: string): Promise<any> {
    const latest = await this.prisma.totFiling.findFirst({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
    });
    return latest
      ? { goodsRate: latest.totGoods.toString(), servicesRate: latest.totServices.toString(), filingFrequency: 'MONTHLY', dueDate: 30 }
      : { goodsRate: String(ETH_TAX.TOT_GOODS_RATE), servicesRate: String(ETH_TAX.TOT_SERVICES_RATE), filingFrequency: 'MONTHLY', dueDate: 30 };
  }

  async getTotFilings(companyId: string, period?: string): Promise<TotFilingView[]> {
    const where: any = { companyId };
    if (period) where.period = period;
    const filings = await this.prisma.totFiling.findMany({ where, orderBy: { period: 'desc' }, take: 100 });
    return filings.map(f => this.toView(f));
  }

  async createTotFiling(companyId: string, data: { period: string; goodsAmount: string; servicesAmount: string }): Promise<TotFilingView> {
    const goods    = new Decimal(data.goodsAmount    || '0');
    const services = new Decimal(data.servicesAmount || '0');
    const calc = calculateTot({ goodsAmount: goods, servicesAmount: services });
    const filing = await this.prisma.totFiling.create({
      data: { companyId, period: data.period, goodsAmount: goods, servicesAmount: services, totGoods: calc.totGoods, totServices: calc.totServices, netPayable: calc.totalTot, status: 'DRAFT' },
    });
    return this.toView(filing);
  }

  async submitTotFiling(companyId: string, filingId: string): Promise<TotFilingView> {
    const filing = await this.prisma.totFiling.findFirst({ where: { id: filingId, companyId } });
    if (!filing) throw new NotFoundException('TOT filing not found');
    const updated = await this.prisma.totFiling.update({ where: { id: filingId }, data: { status: 'SUBMITTED', filedAt: new Date() } });
    return this.toView(updated);
  }

  toView(filing: any): TotFilingView {
    return {
      id: filing.id,
      companyId: filing.companyId,
      period: filing.period,
      goodsAmount: filing.goodsAmount.toString(),
      servicesAmount: filing.servicesAmount.toString(),
      totGoods: filing.totGoods.toString(),
      totServices: filing.totServices.toString(),
      totalTot: filing.netPayable.toString(),
      status: filing.status,
      submittedAt: filing.filedAt?.toISOString() ?? null,
      createdAt: filing.createdAt.toISOString(),
      updatedAt: filing.updatedAt.toISOString(),
    };
  }
}
