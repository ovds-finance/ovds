import { Injectable, NotFoundException } from '@nestjs/common';
import { ETH_TAX } from '@ovds/shared';
import { calculateWht, Decimal } from '@ovds/tax-engine';

import { PrismaService } from '../common/prisma.service';

export interface WhtCertificateView {
  id: string;
  companyId: string;
  certNo: string;
  vendorId: string;
  vendorName: string;
  whtType: string;
  amount: string;
  issueDate: string;
  status: string;
}

/** WHT (Withholding Tax) management extracted from TaxService. */
@Injectable()
export class WhtService {
  constructor(private readonly prisma: PrismaService) {}

  async getWhtSummary(companyId: string, period?: string): Promise<any> {
    const where: any = { companyId };
    if (period) {
      const [yearStr, monthStr] = period.split('-');
      const y = parseInt(yearStr, 10), m = parseInt(monthStr, 10);
      if (!isNaN(y) && !isNaN(m) && m >= 1 && m <= 12) {
        where.invoiceDate = { gte: new Date(y, m - 1, 1), lte: new Date(y, m, 0) };
      }
    }
    const [withholdings, certificates] = await Promise.all([
      this.prisma.whtWithholding.findMany({ where }),
      this.prisma.whtCertificate.findMany({ where }),
    ]);
    const totalWithheld = withholdings.reduce((s, w) => s + Number(w.amount), 0);
    const byType: Record<string, number> = {};
    for (const w of withholdings) byType[w.type] = (byType[w.type] || 0) + Number(w.amount);
    return { totalWithheld, byType, count: withholdings.length, certificatesIssued: certificates.length };
  }

  async getWhtCertificates(companyId: string): Promise<WhtCertificateView[]> {
    const certs = await this.prisma.whtCertificate.findMany({ where: { companyId }, orderBy: { issueDate: 'desc' }, take: 100 });
    return certs.map(c => this.toView(c));
  }

  async createWhtCertificate(companyId: string, data: { vendorId: string; whtType: string; amount: string; period: string }): Promise<WhtCertificateView> {
    const vendor = await this.prisma.vendor.findFirst({ where: { id: data.vendorId } });
    if (!vendor) throw new NotFoundException('Vendor not found');
    const company = await this.prisma.company.findFirst({ where: { id: companyId }, select: { name: true, tin: true } });
    const gross = new Decimal(data.amount || '0');
    const calc = calculateWht({ grossAmount: gross, category: data.whtType as any, isNonResident: data.whtType === 'SERVICES_NR' });
    const certNo = `WHT-${Date.now()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`;
    const cert = await this.prisma.whtCertificate.create({
      data: {
        companyId, certNo, whtType: data.whtType, period: data.period, issueDate: new Date(), status: 'ISSUED',
        agentName: company?.name || 'Withholding Agent', agentTin: company?.tin ?? null,
        supplierName: vendor.name, supplierTin: vendor.tin ?? null,
        grossAmount: calc.grossAmount, whtRate: calc.whtRate, whtAmount: calc.whtAmount, netPayable: calc.netPayable,
      },
    });
    return this.toView(cert);
  }

  whtRateFor(whtType: string): number {
    switch (whtType) {
      case 'SERVICES': case 'SERVICES_NR': case 'RENT': case 'DIVIDEND': case 'INTEREST':
        return ETH_TAX.WHT_SERVICE_RATE;
      default:
        return ETH_TAX.WHT_GOODS_RATE;
    }
  }

  toView(cert: any): WhtCertificateView {
    return {
      id: cert.id, companyId: cert.companyId, certNo: cert.certNo,
      vendorId: cert.supplierTin ?? '', vendorName: cert.supplierName, whtType: cert.whtType,
      amount: cert.whtAmount.toString(), issueDate: cert.issueDate.toISOString().split('T')[0], status: cert.status,
    };
  }
}
