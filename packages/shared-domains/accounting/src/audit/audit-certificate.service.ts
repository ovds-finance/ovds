/**
 * AuditCertificateService
 *
 * Implements the FAMS+OVDS Framework §4 Step 5 — Cryptographic Audit Sign-Off:
 * an authorised auditor signs the OVDS return / IFRS statement digest with
 * their RSA key; the system generates an immutable Audit Certificate Hash.
 *
 * Flow (per framework):
 *   Step 5 — "Auditor signs the OVDS return and IFRS Financial Statements;
 *             system generates an immutable Audit Certificate Hash."
 *
 * Digest construction:
 *   declarationDigest = SHA-256( filingId + '|' + periodKey + '|' + netVatPayable )
 *
 * Certificate hash (tamper-evidence over the whole record):
 *   certificateHash   = SHA-256( id + auditorTin + declarationDigest +
 *                                auditorSignature + signedAt.toISOString() )
 *
 * Verification:
 *   verify() re-checks the auditor's RSA signature against the public key
 *   registered on their AuditorEngagement.  Only VERIFIED certificates gate
 *   statutory submission.
 */
import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { createHash, createVerify, verify as cryptoVerify, constants as cryptoConstants, randomUUID } from 'crypto';

export interface SignOffInput {
  companyId: string;
  filingId: string;
  periodKey: string;
  auditorTin: string;
  /** Base64-encoded RSA signature over declarationDigest */
  auditorSignature: string;
  /** PEM-encoded auditor public key (normally fetched from AuditorEngagement) */
  auditorPublicKeyPem?: string;
  signatureAlgorithm?: 'RSA-SHA512' | 'ECDSA-SHA256';
}

export interface SignOffResult {
  id: string;
  filingId: string;
  periodKey: string;
  auditorTin: string;
  declarationDigest: string;
  certificateHash: string;
  signatureVerified: boolean;
  signedAt: Date;
}

/** Computes the canonical declaration digest for a filing. */
export function computeDeclarationDigest(
  filingId: string,
  periodKey: string,
  netVatPayable: string | number,
): string {
  return createHash('sha256')
    .update(`${filingId}|${periodKey}|${netVatPayable}`, 'utf8')
    .digest('hex');
}

@Injectable()
export class AuditCertificateService {
  private readonly logger = new Logger(AuditCertificateService.name);

  constructor(
    private prisma: {
      auditCertificate: any;
      vatFilingRecord: any;
      /** StatutoryAuditEngagement from main schema (statutory_audit_engagement table). */
      statutoryAuditEngagement: any;
    },
  ) {}

  /**
   * Create an immutable AuditCertificate for a SUBMITTED filing.
   *
   * Steps:
   *   1. Load the filing; require status SUBMITTED (or ACCEPTED).
   *   2. Compute declarationDigest.
   *   3. Verify the auditor's RSA signature over the digest.
   *   4. Persist the certificate with certificateHash.
   *   5. Stamp filing.auditCertificateId.
   */
  async createSignOff(input: SignOffInput): Promise<SignOffResult> {
    // 1. Load the filing.
    const filing = await this.prisma.vatFilingRecord.findFirst({
      where: { id: input.filingId },
    });
    if (!filing) {
      throw new BadRequestException(`VAT filing ${input.filingId} not found`);
    }
    if (filing.status !== 'SUBMITTED' && filing.status !== 'ACCEPTED') {
      throw new BadRequestException(
        `Cannot sign a filing in status "${filing.status}" — it must be SUBMITTED first`,
      );
    }

    // 2. Compute the digest.
    const declarationDigest = computeDeclarationDigest(
      input.filingId,
      input.periodKey,
      filing.netVatPayable,
    );

    // 3. Resolve the auditor's public key.
    const publicKeyPem =
      input.auditorPublicKeyPem ??
      (await this.resolveAuditorPublicKey(input.auditorTin));

    if (!publicKeyPem) {
      this.logger.warn(
        `No public key registered for auditor TIN ${input.auditorTin} — ` +
          `certificate created UNVERIFIED`,
      );
    }

    // 4. Verify the signature.
    const algorithm = input.signatureAlgorithm ?? 'RSA-SHA512';
    let signatureVerified = false;
    if (publicKeyPem) {
      signatureVerified = this.verifySignature(
        declarationDigest,
        input.auditorSignature,
        publicKeyPem,
        algorithm,
      );
      if (!signatureVerified) {
        throw new BadRequestException(
          `Auditor signature verification FAILED for filing ${input.filingId} — ` +
            `the digest does not match or the key is wrong`,
        );
      }
    }

    // 5. Persist the certificate.
    const signedAt = new Date();
    const id = randomUUID();

    // certificateHash covers the whole record for tamper-evidence.
    const certificateHash = createHash('sha256')
      .update(
        id + input.auditorTin + declarationDigest + input.auditorSignature +
          signedAt.toISOString(),
        'utf8',
      )
      .digest('hex');

    const cert = await this.prisma.auditCertificate.create({
      data: {
        id,
        companyId:        input.companyId,
        filingId:         input.filingId,
        periodKey:        input.periodKey,
        auditorTin:        input.auditorTin,
        declarationDigest,
        auditorSignature: input.auditorSignature,
        signatureAlgorithm: algorithm,
        signatureVerified,
        verifiedAt:       signatureVerified ? signedAt : null,
        certificateHash,
        signedAt,
      },
    });

    // 6. Stamp the filing.
    await this.prisma.vatFilingRecord.update({
      where: { id: input.filingId },
      data: { auditCertificateId: id },
    }).catch((err: Error) =>
      // Non-fatal: the column may not exist yet on older migrations.
      this.logger.warn(`Could not stamp filing with certificate id: ${err.message}`),
    );

    this.logger.log(
      `AUDIT CERTIFICATE ${id} created for filing ${input.filingId} period ` +
        `${input.periodKey} by auditor ${input.auditorTin} (verified=${signatureVerified})`,
    );

    return {
      id,
      filingId: input.filingId,
      periodKey: input.periodKey,
      auditorTin: input.auditorTin,
      declarationDigest,
      certificateHash,
      signatureVerified,
      signedAt,
    };
  }

  /**
   * Verify a certificate's integrity — recomputes the certificateHash
   * and re-checks the auditor signature. Used by the auditor portal to
   * prove a sign-off has not been tampered with.
   */
  async verifyCertificate(certificateId: string): Promise<{
    id: string;
    hashIntact: boolean;
    signatureValid: boolean;
  }> {
    const cert = await this.prisma.auditCertificate.findUnique({
      where: { id: certificateId },
    });
    if (!cert) throw new BadRequestException(`Certificate ${certificateId} not found`);

    const recomputedHash = createHash('sha256')
      .update(
        cert.id + cert.auditorTin + cert.declarationDigest + cert.auditorSignature +
          new Date(cert.signedAt).toISOString(),
        'utf8',
      )
      .digest('hex');

    const hashIntact = recomputedHash === cert.certificateHash;

    const publicKeyPem = await this.resolveAuditorPublicKey(cert.auditorTin);
    const signatureValid = publicKeyPem
      ? this.verifySignature(
          cert.declarationDigest,
          cert.auditorSignature,
          publicKeyPem,
          cert.signatureAlgorithm,
        )
      : false;

    if (!hashIntact) {
      this.logger.error(
        `AUDIT CERTIFICATE TAMPERING DETECTED: certificate ${certificateId} ` +
          `hash mismatch — stored=${cert.certificateHash} recomputed=${recomputedHash}`,
      );
    }

    return { id: certificateId, hashIntact, signatureValid };
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  /** Fetch the auditor's registered public key from their engagement record. */
  private async resolveAuditorPublicKey(auditorTin: string): Promise<string | null> {
    try {
      // Look up the most recent ACTIVE engagement for this auditor TIN.
      const engagement = await this.prisma.statutoryAuditEngagement.findFirst({
        where: { auditorTin, status: 'ACTIVE' },
        orderBy: { createdAt: 'desc' },
        select: { auditorPublicKey: true, keyAlgorithm: true },
      });
      return engagement?.auditorPublicKey ?? null;
    } catch {
      return null;
    }
  }

  private verifySignature(
    digestHex: string,
    signatureB64: string,
    publicKeyPem: string,
    algorithm: string,
  ): boolean {
    try {
      if (algorithm === 'ECDSA-SHA256') {
        return cryptoVerify(
          'sha256',
          Buffer.from(digestHex, 'utf8'),
          { key: publicKeyPem, format: 'pem' } as any,
          Buffer.from(signatureB64, 'base64'),
        );
      }
      // Default: RSA-SHA512
      const verifier = createVerify('RSA-SHA512');
      verifier.update(digestHex, 'utf8');
      return verifier.verify(
        { key: publicKeyPem, padding: cryptoConstants.RSA_PKCS1_PSS_PADDING },
        Buffer.from(signatureB64, 'base64'),
      );
    } catch (err) {
      this.logger.error(`Signature verification error: ${(err as Error).message}`);
      return false;
    }
  }
}
