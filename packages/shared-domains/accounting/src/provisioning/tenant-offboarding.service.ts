import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaClient } from '@ovds/database';
import * as fs from 'fs/promises';
import * as path from 'path';

@Injectable()
export class TenantOffboardingService {
  private prisma = new PrismaClient();

  async exportAndPurgeTenant(tenantId: string, outputDirectory: string): Promise<string> {
    const company = await this.prisma.company.findUnique({ where: { id: tenantId }, select: { subdomain: true, name: true } });
    if (!company) {
      throw new NotFoundException(`Tenant configuration context [${tenantId}] not found.`);
    }

    const customerArchive = await this.prisma.$transaction(async (tx) => {
      const accounts = await tx.account.findMany({ where: { companyId: tenantId } });
      const journalEntries = await tx.journalEntry.findMany({
        where: { companyId: tenantId },
        include: { lines: true },
      });
      return { metadata: company, exportedAt: new Date().toISOString(), chartOfAccounts: accounts, generalLedger: journalEntries };
    });

    const fileName = `tenant_archive_${company.subdomain}_${Date.now()}.json`;
    const targetFilePath = path.join(outputDirectory, fileName);
    await fs.mkdir(outputDirectory, { recursive: true });
    await fs.writeFile(targetFilePath, JSON.stringify(customerArchive, (_k, v) => (typeof v === 'bigint' ? v.toString() : v), 2), 'utf-8');

    await this.prisma.company.delete({ where: { id: tenantId } });
    return targetFilePath;
  }
}
