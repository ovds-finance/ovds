/**
 * DocumentTokenService — secure token generation and validation for customer document downloads.
 *
 * Implements FR-NOT-3: tokenized download links allowing customers to download
 * fiscal documents (invoices, receipts) without an OVDS login.
 *
 * Tokens are:
 * - Cryptographically secure (64-char base64url)
 * - Single-use per document type (configurable)
 * - Time-limited (default 7 days, configurable via EIMS_DOCUMENT_TOKEN_TTL_HOURS)
 * - Scoped to company for isolation
 */
import { randomBytes } from 'crypto';

import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../../common/prisma.service';

export interface CreateTokenOptions {
  companyId: string;
  documentId: string;
  documentType: 'REGISTRATION' | 'RECEIPT_SALES' | 'RECEIPT_WITHHOLDING';
  ttlHours?: number;
}

export interface TokenValidationResult {
  valid: boolean;
  companyId: string;
  documentId: string;
  documentType: string;
  expiresAt: Date;
}

@Injectable()
export class DocumentTokenService {
  private readonly logger = new Logger(DocumentTokenService.name);
  private readonly defaultTtlHours: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.defaultTtlHours = config.get<number>('EIMS_DOCUMENT_TOKEN_TTL_HOURS') ?? 168; // 7 days
  }

  /**
   * Generate a secure download token for a fiscal document.
   * Creates a cryptographically random token, stores it with expiry, returns the token.
   */
  async createToken(opts: CreateTokenOptions): Promise<string> {
    const token = this.generateSecureToken();
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + (opts.ttlHours ?? this.defaultTtlHours));

    await this.prisma.eimsDocumentToken.create({
      data: {
        companyId: opts.companyId,
        token,
        documentId: opts.documentId,
        documentType: opts.documentType,
        expiresAt,
      },
    });

    this.logger.log(`Created document token for ${opts.documentType} ${opts.documentId} (company: ${opts.companyId})`);
    return token;
  }

  /**
   * Validate a token and return document info if valid.
   * Checks: token exists, not expired, not already downloaded (optional).
   * Consumes the token by marking downloadedAt (single-use by default).
   */
  async validateAndConsumeToken(token: string, consume = true): Promise<TokenValidationResult> {
    const record = await this.prisma.eimsDocumentToken.findUnique({
      where: { token },
    });

    if (!record) {
      throw new NotFoundException('Invalid or expired download link');
    }

    if (record.expiresAt < new Date()) {
      throw new ForbiddenException('Download link has expired');
    }

    if (record.downloadedAt && consume) {
      throw new ForbiddenException('Download link has already been used');
    }

    if (consume) {
      await this.prisma.eimsDocumentToken.update({
        where: { id: record.id },
        data: { downloadedAt: new Date() },
      });
    }

    return {
      valid: true,
      companyId: record.companyId,
      documentId: record.documentId,
      documentType: record.documentType,
      expiresAt: record.expiresAt,
    };
  }

  /**
   * Validate token without consuming (for preview/verification).
   */
  async validateToken(token: string): Promise<TokenValidationResult> {
    return this.validateAndConsumeToken(token, false);
  }

  /**
   * Revoke a token (mark as used) - for security incident response.
   */
  async revokeToken(token: string): Promise<void> {
    await this.prisma.eimsDocumentToken.update({
      where: { token },
      data: { downloadedAt: new Date() },
    });
    this.logger.warn(`Revoked document token: ${token.slice(0, 12)}...`);
  }

  /**
   * Clean up expired tokens (run via cron).
   */
  async cleanupExpiredTokens(): Promise<number> {
    const result = await this.prisma.eimsDocumentToken.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
    if (result.count > 0) {
      this.logger.log(`Cleaned up ${result.count} expired document tokens`);
    }
    return result.count;
  }

  /**
   * Generate a cryptographically secure URL-safe base64 token (64 chars).
   */
  private generateSecureToken(): string {
    // 48 bytes -> 64 base64url chars
    return randomBytes(48).toString('base64url');
  }

  /**
   * Build a full download URL for a token.
   * Used by NotificationService to construct customer-facing links.
   */
  buildDownloadUrl(token: string): string {
    const baseUrl = this.config.get<string>('EIMS_PUBLIC_BASE_URL') ?? this.config.get<string>('APP_BASE_URL') ?? 'http://localhost:4200';
    return `${baseUrl.replace(/\/$/, '')}/eims/download/${token}`;
  }
}