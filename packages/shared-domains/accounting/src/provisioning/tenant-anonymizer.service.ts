import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaClient } from '@ovds/database';
import { createTenantClient } from '@ovds/shared-domains-infra';
import * as crypto from 'crypto';

@Injectable()
export class TenantAnonymizerService {
  private readonly basePrisma = new PrismaClient();

  async scrubTenantPII(tenantId: string): Promise<{ affectedEntries: number }> {
    const company = await this.basePrisma.company.findUnique({ where: { id: tenantId }, select: { subdomain: true, name: true } });
    if (!company) {
      throw new NotFoundException(`Target tenant space [${tenantId}] not found.`);
    }

    const prisma = createTenantClient(new PrismaClient(), { tenantId, subdomain: company.subdomain ?? '' });
    return await prisma.$transaction(async (tx) => {
      const saltedHash = crypto.createHash('sha256').update(company.name + Date.now()).digest('hex').substring(0, 12);
      await tx.company.update({ where: { id: tenantId }, data: { name: `Anonymized Client Profile ${saltedHash}` } });

      const entries = await tx.journalEntry.findMany();
      for (const entry of entries) {
        if (entry.description) {
          const obfuscatedNarrative = crypto.createHash('sha256').update(entry.description).digest('hex').substring(0, 16);
          await tx.journalEntry.update({
            where: { id: entry.id },
            data: { description: `ARCHIVE-REF-${obfuscatedNarrative.toUpperCase()}` },
          });
        }
      }

      return { affectedEntries: entries.length };
    });
  }
}
