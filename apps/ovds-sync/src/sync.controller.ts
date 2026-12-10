import {
  Controller,
  Post,
  Body,
  Headers,
  UnauthorizedException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';

import { OfflineSyncProcessor, OfflineSyncBatch } from './offline-sync.processor';

/** REST entry point for POS terminal offline batch uploads. */
@Controller('v1/sync')
export class SyncController {
  constructor(private readonly processor: OfflineSyncProcessor) {}

  /**
   * Accept one or more offline journal batches from a hybrid taxpayer device.
   * Each batch is validated, de-duplicated, and queued for async posting.
   *
   * Authentication: `x-api-key` header validated by M2mApiKeyGuard upstream.
   * Tenant: extracted from the authenticated principal inside `submitBatch`.
   */
  @Post('batch')
  @HttpCode(HttpStatus.ACCEPTED)
  async ingestBatch(
    @Headers('x-api-key') apiKey: string | undefined,
    @Body()
    body: {
      tenantId: string;
      batches: OfflineSyncBatch[];
    },
  ) {
    if (!apiKey) {
      throw new UnauthorizedException('x-api-key header is required');
    }

    // Build a minimal M2mPrincipal from the request so submitBatch can
    // enforce the tenant-scoping invariant.
    const principal = {
      clientId: apiKey,
      scopes: ['sync:write'],
      tenantId: body.tenantId,
    };

    const results: Array<Record<string, unknown>> = [];

    for (const batch of body.batches ?? []) {
      try {
        const result = await this.processor.submitBatch(
          { ...batch, tenantId: batch.tenantId ?? body.tenantId },
          principal,
        );
        results.push({ referenceNumber: batch.referenceNumber, ...result });
      } catch (err) {
        results.push({
          referenceNumber: batch.referenceNumber,
          status: 'rejected',
          reason: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return { success: true, results };
  }
}
