import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaClient } from '@ovds/database';
import Decimal from 'decimal.js';

export interface JournalEntryPostedEvent {
  entryId: string;
  tenantId: string;
}

@Injectable()
export class BalancesValidatorListener {
  private prisma = new PrismaClient();

  @OnEvent('journal.entry.posted')
  async handleJournalEntryVerification(payload: JournalEntryPostedEvent) {
    const { entryId, tenantId } = payload;
    try {
      const lines = await this.prisma.journalLine.findMany({
        where: {
          journalEntryId: entryId,
          journalEntry: { companyId: tenantId },
        },
        select: { debit: true, credit: true },
      });

      // Decimal, never float: 100.0002 - 100.0001 in binary float overshoots
      // EPSILON and false-positives a breach at exactly-epsilon imbalance.
      const totalDebits = lines.reduce((acc, line) => acc.plus(new Decimal(line.debit)), new Decimal(0));
      const totalCredits = lines.reduce((acc, line) => acc.plus(new Decimal(line.credit)), new Decimal(0));
      const imbalanceDifference = totalDebits.minus(totalCredits).abs();
      const EPSILON = new Decimal('0.0001');

      if (imbalanceDifference.gt(EPSILON)) {
        await this.handleImbalancedLedgerBreach(entryId, tenantId, Number(totalDebits), Number(totalCredits));
      }
    } catch (criticalFaultError: unknown) {
      console.error(`🚨 System Validation Fault for Tenant Context [${tenantId}]:`, (criticalFaultError as Error).message);
    }
  }

  private async handleImbalancedLedgerBreach(entryId: string, tenantId: string, debits: number, credits: number) {
    console.error(
      `❌ LEDGER ARITHMETIC BREACH DETECTED: ` +
      `Journal Entry [${entryId}] under Tenant [${tenantId}] is structurally out of balance! ` +
      `Total Debits: ${debits}, Total Credits: ${credits}`
    );
  }
}
