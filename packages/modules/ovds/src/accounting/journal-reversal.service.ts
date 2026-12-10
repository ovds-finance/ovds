import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { PrismaClient } from '@ovds/database';
import { AuditChainService } from '@ovds/shared-domains-accounting';

export interface ReverseJournalEntryInput {
  journalEntryId: string;
  companyId: string;
  reason: string;
  userId?: string;
}

export interface ReversalResult {
  success: boolean;
  reversalId: string;
  originalId: string;
  description: string;
  message: string;
}

@Injectable()
export class JournalReversalService {
  private readonly logger = new Logger(JournalReversalService.name);

  constructor(
    private prisma: PrismaClient,
    private auditChain: AuditChainService,
  ) {}

  async reverse(input: ReverseJournalEntryInput): Promise<ReversalResult> {
    const { journalEntryId, companyId, reason, userId } = input;

    return this.prisma.$transaction(async (tx) => {
      const original = await tx.journalEntry.findUnique({
        where: { id: journalEntryId },
        include: { journalLine: true },
      });

      if (!original) {
        throw new NotFoundException('Journal entry not found');
      }

      if (original.companyId !== companyId) {
        throw new ForbiddenException('Journal entry does not belong to this company');
      }

      if (original.reference?.startsWith('REVERSED_BY_')) {
        throw new BadRequestException('Journal entry has already been reversed');
      }

      // Create the mirrored reversal entry (debits↔credits swapped).
      const reversal = await tx.journalEntry.create({
        data: {
          companyId,
          date: new Date(),
          description: `Reversal of ${original.id}: ${reason}`,
          reference: original.id,
          status: 'POSTED',
          postedBy: userId ?? null,
          period: new Date().toISOString().slice(0, 7),
          journalLine: {
            create: original.journalLine.map((line) => ({
              accountId: line.accountId,
              description: `Reversal: ${line.description ?? ''}`,
              debit: line.credit,
              credit: line.debit,
              taxType: line.taxType,
              companyId,
              costCenterId: line.costCenterId,
            })),
          },
        },
        include: { journalLine: true },
      });

      // Mark the original entry as reversed (application-layer immutability marker).
      // Note: DB-level triggers still block financial field changes on the original.
      await tx.journalEntry.update({
        where: { id: journalEntryId },
        data: { reference: `REVERSED_BY_${reversal.id}` },
      });

      // Write an immutable compliance audit log entry.
      const auditLogEntry = await tx.auditLog.create({
        data: {
          companyId,
          action: 'REVERSE',
          userId: userId ?? companyId,
          details: JSON.stringify({
            entityType: 'JournalEntry',
            entityId: reversal.id,
            originalId: original.id,
            reversalId: reversal.id,
            reason,
          }),
        },
      });

      // Append both the new GL entry and the audit log event to the hash chain
      // so the reversal is tamper-evidently recorded.
      await this.auditChain.append(
        tx as any,
        'JournalEntry',
        reversal.id,
        companyId,
        { id: reversal.id, description: reversal.description, reference: reversal.reference, status: reversal.status },
      );
      await this.auditChain.append(
        tx as any,
        'AuditLog',
        auditLogEntry.id,
        companyId,
        { id: auditLogEntry.id, action: auditLogEntry.action, details: auditLogEntry.details },
      );

      return {
        success: true,
        reversalId: reversal.id,
        originalId: original.id,
        description: reversal.description,
        message: `Journal entry ${original.id} reversed successfully. Reversal ID: ${reversal.id}`,
      };
    });
  }
}
