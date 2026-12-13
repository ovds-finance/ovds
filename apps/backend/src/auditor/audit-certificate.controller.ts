/**
 * AuditCertificateController
 *
 * Exposes the cryptographic audit sign-off endpoints required by
 * FAMS+OVDS Framework §4 Step 5.
 *
 * Routes:
 *   POST /audit-certificate/engagements             — register an auditor engagement + public key
 *   GET  /audit-certificate/engagements             — list engagements for a company
 *   POST /audit-certificate/sign-off                — create cryptographic AuditCertificate
 *   GET  /audit-certificate/sign-off/digest         — compute digest for auditor to sign
 *   GET  /audit-certificate/certificates/:id/verify — verify a certificate's integrity
 *   GET  /audit-certificate/certificates            — list certificates for a company/period
 */
import {
  Controller, Get, Post, Body, Param, Query, Request,
  UseGuards, HttpCode, HttpStatus, BadRequestException, Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import {
  AuditCertificateService,
  computeDeclarationDigest,
} from '@ovds/shared-domains-accounting';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PrismaService } from '../common/prisma.service';


@ApiTags('audit-certificates')
@Controller('audit-certificate')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AuditCertificateController {
  private readonly logger = new Logger(AuditCertificateController.name);
  private readonly certService: AuditCertificateService;

  constructor(private readonly prisma: PrismaService) {
    // Construct the cert service with the backend's concrete Prisma client.
    this.certService = new AuditCertificateService(prisma as any);
  }

  // ── Engagements ────────────────────────────────────────────────────────────

  @Post('engagements')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a statutory audit engagement and auditor RSA public key' })
  async createEngagement(
    @Body() body: {
      companyId?: string;
      auditorTin: string;
      auditorName: string;
      firmName?: string;
      engagementPeriod: string;
      engagementType?: string;
      auditorPublicKey?: string;
      keyAlgorithm?: string;
      startDate: string;
      endDate?: string;
    },
    @Request() req: any,
  ) {
    const companyId = body.companyId ?? req.user?.companyId;
    if (!companyId) throw new BadRequestException('companyId is required');
    if (!body.auditorTin) throw new BadRequestException('auditorTin is required');

    const engagement = await (this.prisma as any).statutoryAuditEngagement.create({
      data: {
        companyId,
        auditorTin:      body.auditorTin,
        auditorName:     body.auditorName,
        firmName:        body.firmName ?? null,
        engagementPeriod: body.engagementPeriod,
        engagementType:  body.engagementType ?? 'EXTERNAL',
        auditorPublicKey: body.auditorPublicKey ?? null,
        keyAlgorithm:    body.keyAlgorithm ?? 'RSA-SHA512',
        status:          'ACTIVE',
        authorizedByUserId: req.user?.userId ?? null,
        authorizedAt:    new Date(),
        startDate:       new Date(body.startDate),
        endDate:         body.endDate ? new Date(body.endDate) : null,
      },
    });

    this.logger.log(
      `Audit engagement created: ${engagement.id} for auditor ${body.auditorTin} ` +
        `on company ${companyId}`,
    );
    return { success: true, data: engagement };
  }

  @Get('engagements')
  @Roles('ADMIN', 'FINANCE', 'AUDITOR', 'EXTERNAL_AUDITOR', 'TAX_INSPECTOR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List statutory audit engagements for a company' })
  async listEngagements(
    @Query('companyId') companyId?: string,
    @Query('status')    status?: string,
    @Request() req?: any,
  ) {
    const cid = companyId ?? req?.user?.companyId;
    const where: any = cid ? { companyId: cid } : {};
    if (status) where.status = status;
    const engagements = await (this.prisma as any).statutoryAuditEngagement.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      // Never expose the raw private key material — select only metadata.
      select: {
        id: true, companyId: true, auditorTin: true, auditorName: true,
        firmName: true, engagementPeriod: true, engagementType: true,
        keyAlgorithm: true, status: true, startDate: true, endDate: true,
        authorizedAt: true, createdAt: true,
        // hasPublicKey — boolean indicator so callers know sign-off is possible.
        auditorPublicKey: false,
      },
    });
    return { success: true, data: engagements };
  }

  // ── Sign-off ───────────────────────────────────────────────────────────────

  @Post('sign-off')
  @Roles('ADMIN', 'FINANCE', 'EXTERNAL_AUDITOR', 'AUDITOR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a cryptographic audit sign-off certificate (Framework §4 Step 5)',
    description:
      'The auditor computes declarationDigest = SHA-256(filingId|periodKey|netVatPayable) ' +
      'locally, signs it with their RSA-4096 private key, and submits the base64 signature. ' +
      'The system verifies it against the registered public key and writes an immutable ' +
      'AuditCertificate with certificateHash.',
  })
  @ApiResponse({ status: 201, description: 'Immutable AuditCertificate created' })
  async createSignOff(
    @Body() body: {
      companyId?: string;
      filingId: string;
      periodKey: string;
      auditorTin: string;
      auditorSignature: string;
      auditorPublicKey?: string;
      signatureAlgorithm?: 'RSA-SHA512' | 'ECDSA-SHA256';
    },
    @Request() req: any,
  ) {
    const companyId = body.companyId ?? req?.user?.companyId;
    if (!companyId) throw new BadRequestException('companyId is required');

    const result = await this.certService.createSignOff({
      companyId,
      filingId:         body.filingId,
      periodKey:        body.periodKey,
      auditorTin:       body.auditorTin,
      auditorSignature: body.auditorSignature,
      auditorPublicKeyPem: body.auditorPublicKey,
      signatureAlgorithm: body.signatureAlgorithm,
    });

    return { success: true, data: result };
  }

  @Get('sign-off/digest')
  @Roles('ADMIN', 'FINANCE', 'EXTERNAL_AUDITOR', 'AUDITOR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Compute the declaration digest that the auditor must sign',
    description:
      'Returns the SHA-256 hex string the auditor must sign with their private key. ' +
      'The auditor calls this endpoint, signs the returned digest, then POSTs to /audit-certificate/sign-off.',
  })
  async getDigest(
    @Query('filingId')      filingId: string,
    @Query('periodKey')     periodKey: string,
    @Query('companyId')     companyId?: string,
    @Request()              req?: any,
  ) {
    if (!filingId || !periodKey) {
      throw new BadRequestException('filingId and periodKey are required');
    }
    const cid = companyId ?? req?.user?.companyId;
    const filing = await (this.prisma as any).vatFilingRecord.findFirst({
      where: { id: filingId, ...(cid ? { tenantId: cid } : {}) },
      select: { netVatPayable: true, status: true, periodKey: true },
    });
    if (!filing) throw new BadRequestException(`Filing ${filingId} not found`);

    const digest = computeDeclarationDigest(filingId, periodKey, filing.netVatPayable);
    return {
      success: true,
      data: {
        filingId,
        periodKey,
        netVatPayable: filing.netVatPayable,
        filingStatus: filing.status,
        declarationDigest: digest,
        instructions: 'Sign this digest with your RSA-4096 private key (SHA-512 hash), ' +
          'base64-encode the result, then POST to /audit-certificate/sign-off.',
      },
    };
  }

  // ── Certificate verification ───────────────────────────────────────────────

  @Get('certificates/:id/verify')
  @Roles('ADMIN', 'FINANCE', 'AUDITOR', 'EXTERNAL_AUDITOR', 'TAX_INSPECTOR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify an AuditCertificate integrity (hash + signature)' })
  async verifyCertificate(@Param('id') id: string) {
    const result = await this.certService.verifyCertificate(id);
    return { success: true, data: result };
  }

  @Get('certificates')
  @Roles('ADMIN', 'FINANCE', 'AUDITOR', 'EXTERNAL_AUDITOR', 'TAX_INSPECTOR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List AuditCertificates for a company and optional period' })
  async listCertificates(
    @Query('companyId') companyId?: string,
    @Query('periodKey') periodKey?: string,
    @Request() req?: any,
  ) {
    const cid = companyId ?? req?.user?.companyId;
    const where: any = cid ? { companyId: cid } : {};
    if (periodKey) where.periodKey = periodKey;

    const certs = await (this.prisma as any).auditCertificate.findMany({
      where,
      orderBy: { signedAt: 'desc' },
      select: {
        id: true, filingId: true, periodKey: true, auditorTin: true,
        declarationDigest: true, signatureAlgorithm: true,
        signatureVerified: true, verifiedAt: true,
        certificateHash: true, signedAt: true, engagementId: true,
      },
    });
    return { success: true, data: certs };
  }
}
