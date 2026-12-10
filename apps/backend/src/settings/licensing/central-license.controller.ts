/**
 * CentralLicenseController — central SaaS side of the self-hosted
 * license-refresh protocol (gap G9b).
 *
 *   POST /api/v1/licensing/refresh-token   { licenseKey, companyId? }
 *
 * Called by self-hosted instances (`POST /api/platform/license/refresh`
 * with CENTRAL_SAAS_URL set) to learn which modules their license key
 * currently unlocks. The license key itself is the credential — there is
 * intentionally no user JWT on this route — but the key's RSA signature
 * is fully verified offline before anything is returned.
 *
 * Response: { success, data: { companyId, unlockedModules, expiresAt,
 *                               signedToken } }
 * `signedToken` is an RS256 JWT (14-day validity) when
 * LICENSE_SIGNING_PRIVATE_KEY is configured on the central server;
 * otherwise null (self-hosted clients still merge `unlockedModules`).
 */
import * as crypto from 'crypto';

import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { PrismaService } from '../../common/prisma.service';
import { AirGappedLicenseService } from '../../core/licensing/air-gapped-license.service';

const TOKEN_TTL_SECONDS = 14 * 24 * 60 * 60;

function base64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

@ApiTags('licensing-central')
@Controller('v1/licensing')
export class CentralLicenseController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly licenseService: AirGappedLicenseService,
  ) {}

  @Post('refresh-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify a license key and return its unlocked modules (central SaaS)' })
  async refreshToken(@Body() body: { licenseKey?: string; companyId?: string }) {
    if (!body?.licenseKey) {
      throw new BadRequestException('licenseKey is required');
    }

    const activation = await this.prisma.licenseActivation.findFirst({
      where: { licenseKey: body.licenseKey, isValid: true },
      orderBy: { createdAt: 'desc' },
    });
    if (!activation) {
      throw new UnauthorizedException('Unknown or revoked license key');
    }
    if (body.companyId && body.companyId !== activation.companyId) {
      throw new UnauthorizedException('License key is bound to a different company');
    }

    const verification = this.licenseService.verifyLicense(body.licenseKey, activation.companyId);
    if (!verification.valid) {
      throw new UnauthorizedException('License signature verification failed or license expired');
    }

    let unlockedModules: string[] = [];
    try {
      unlockedModules = JSON.parse(activation.registeredModules || '[]');
    } catch {
      unlockedModules = [];
    }

    return {
      success: true,
      data: {
        companyId: activation.companyId,
        unlockedModules,
        expiresAt: activation.expiresAt?.toISOString() || null,
        signedToken: this.signEntitlementToken(activation.companyId, unlockedModules),
      },
    };
  }

  private signEntitlementToken(companyId: string, modules: string[]): string | null {
    const privateKey = process.env.LICENSE_SIGNING_PRIVATE_KEY;
    if (!privateKey) return null;

    const now = Math.floor(Date.now() / 1000);
    const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const payload = base64Url(
      JSON.stringify({
        iss: 'ovds-central',
        sub: companyId,
        companyId,
        modules,
        jti: crypto.randomUUID(),
        iat: now,
        exp: now + TOKEN_TTL_SECONDS,
      }),
    );
    const signingInput = `${header}.${payload}`;
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(signingInput);
    const signature = base64Url(signer.sign(privateKey));
    return `${signingInput}.${signature}`;
  }
}
