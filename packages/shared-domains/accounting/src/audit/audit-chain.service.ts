/**
 * AuditChainService
 *
 * Implements the FAMS+OVDS Compliance Framework §1 Append-Only Immutable Ledger
 * requirement: every JournalEntry creation and AuditLog write appends a hash-chain
 * row to audit_ledger_chain.
 *
 * Chain structure
 * ───────────────
 *   dataHash    = SHA-256( canonical JSON of the entity payload )
 *   previousHash = chainHash of the last row for this companyId (null for genesis)
 *   chainHash   = SHA-256( entityType + entityId + dataHash + (previousHash ?? '') )
 *
 * Verification
 * ────────────
 *   verify( companyId ) walks all chain rows in creation order and recomputes
 *   each chainHash.  Any mismatch means a row was tampered with or deleted.
 *
 * Usage
 * ─────
 *   Call append() inside the same Prisma $transaction that creates a JournalEntry
 *   or AuditLog so the chain row and the entity row are committed atomically.
 *
 *   Example (inside a $transaction tx):
 *     const entry = await tx.journalEntry.create({ ... });
 *     await auditChainService.append(tx, 'JournalEntry', entry.id, entry.companyId, entry);
 */
import { Injectable, Logger } from '@nestjs/common';
import type { PrismaClient } from '@ovds/database';
import { createHash } from 'crypto';

/** Minimal Prisma transaction client interface required by this service. */
export interface AuditChainTx {
  auditLedgerChain: {
    findFirst(args: {
      where: { companyId: string };
      orderBy: { createdAt: 'desc' };
      select: { chainHash: true };
    }): Promise<{ chainHash: string } | null>;
    create(args: {
      data: {
        companyId: string;
        entityType: string;
        entityId: string;
        dataHash: string;
        previousHash: string | null;
        chainHash: string;
      };
    }): Promise<unknown>;
  };
}

export interface ChainVerificationResult {
  companyId: string;
  chainLength: number;
  intact: boolean;
  firstBrokenAt?: string; // entityId of first tampered row
  checkedAt: Date;
}

@Injectable()
export class AuditChainService {
  private readonly logger = new Logger(AuditChainService.name);

  /**
   * Append a new hash-chain link.
   *
   * @param tx         Prisma transaction client (or the main PrismaService)
   * @param entityType Discriminator: 'JournalEntry', 'AuditLog', etc.
   * @param entityId   UUID of the entity row just created
   * @param companyId  Tenant boundary for chain lookup
   * @param payload    The entity object (will be serialised to canonical JSON)
   */
  async append(
    tx: AuditChainTx,
    entityType: string,
    entityId: string,
    companyId: string,
    payload: object,
  ): Promise<void> {
    // 1. Hash the entity payload.
    const dataHash = createHash('sha256')
      .update(JSON.stringify(payload), 'utf8')
      .digest('hex');

    // 2. Find the tip of the chain for this company.
    const tip = await tx.auditLedgerChain.findFirst({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
      select: { chainHash: true },
    });
    const previousHash = tip?.chainHash ?? null;

    // 3. Compute the new link hash.
    const chainHash = createHash('sha256')
      .update(entityType + entityId + dataHash + (previousHash ?? ''), 'utf8')
      .digest('hex');

    // 4. Persist — this row must be in the same transaction as the entity.
    await tx.auditLedgerChain.create({
      data: {
        companyId,
        entityType,
        entityId,
        dataHash,
        previousHash,
        chainHash,
      },
    });

    this.logger.debug(
      `AuditChain: appended ${entityType}/${entityId} for company ${companyId} ` +
        `(chainHash=${chainHash.slice(0, 12)}…)`,
    );
  }

  /**
   * Verify the entire chain for a company.
   *
   * Loads all rows in ascending creation order and recomputes each chainHash.
   * Returns intact=false and firstBrokenAt if any mismatch is found.
   *
   * @param prisma  Read-only Prisma client (not a transaction)
   * @param companyId
   */
  async verify(
    prisma: Pick<PrismaClient, 'auditLedgerChain'>,
    companyId: string,
  ): Promise<ChainVerificationResult> {
    const rows = await prisma.auditLedgerChain.findMany({
      where: { companyId },
      orderBy: { createdAt: 'asc' },
      select: {
        entityType: true,
        entityId: true,
        dataHash: true,
        previousHash: true,
        chainHash: true,
      },
    });

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const expectedPreviousHash = i === 0 ? null : rows[i - 1].chainHash;

      if (row.previousHash !== expectedPreviousHash) {
        this.logger.error(
          `AuditChain BREACH: previousHash mismatch at row ${i} ` +
            `(entityId=${row.entityId}) for company ${companyId}`,
        );
        return {
          companyId,
          chainLength: rows.length,
          intact: false,
          firstBrokenAt: row.entityId,
          checkedAt: new Date(),
        };
      }

      const recomputed = createHash('sha256')
        .update(
          row.entityType + row.entityId + row.dataHash + (row.previousHash ?? ''),
          'utf8',
        )
        .digest('hex');

      if (recomputed !== row.chainHash) {
        this.logger.error(
          `AuditChain BREACH: chainHash mismatch at row ${i} ` +
            `(entityId=${row.entityId}) for company ${companyId}`,
        );
        return {
          companyId,
          chainLength: rows.length,
          intact: false,
          firstBrokenAt: row.entityId,
          checkedAt: new Date(),
        };
      }
    }

    this.logger.debug(
      `AuditChain: verified ${rows.length} links for company ${companyId} — INTACT`,
    );
    return {
      companyId,
      chainLength: rows.length,
      intact: true,
      checkedAt: new Date(),
    };
  }
}
