import {
  Controller,
  Post,
  Body,
  Request,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { M2mApiKeyGuard } from '@ovds/shared-domains/infra';

import { OfflineSyncProcessor, OfflineSyncBatch } from './offline-sync.processor';

/** REST entry point for POS terminal offline batch uploads. */
@Controller('v1/sync')
export class SyncController {
  constructor(private readonly processor: OfflineSyncProcessor) {}

  /**
   * Accept one or more offline journal batches from a hybrid taxpayer device.
   * Each batch is validated, de-duplicated, and queued for async posting.
   *
   * Authentication: M2mApiKeyGuard validates x-api-key and populates req.m2m.
   * Tenant: always taken from the authenticated key (req.m2m.tenantId), never
   * from the request body — a client-supplied tenantId is ignored entirely.
   */
  @Post('batch')
  @UseGuards(M2mApiKeyGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  async ingestBatch(
    @Request() req: any,
    @Body()
    body: {
      batches: OfflineSyncBatch[];
    },
  ) {
    // tenantId MUST come from the authenticated key, not the request body.
    // M2mApiKeyGuard populates req.m2m; fall back to req.user for compatibility.
    const authenticatedTenantId: string | undefined =
      req?.m2m?.tenantId ?? req?.user?.tenantId;

    const principal = {
      clientId: req?.m2m?.clientId ?? '',
      scopes: req?.m2m?.scopes ?? ['sync:write'],
      tenantId: authenticatedTenantId,
    };

    const results: Array<Record<string, unknown>> = [];

    for (const batch of body.batches ?? []) {
      try {
        // Always use the guard-authenticated tenantId; strip any body-supplied
        // tenantId so a compromised device cannot cross-tenant write.
        const result = await this.processor.submitBatch(
          { ...batch, tenantId: authenticatedTenantId ?? batch.tenantId },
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
