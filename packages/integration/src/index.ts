/**
 * @ovds/integration — concrete integration implementations.
 *
 * Source recreated from the compiled dist declarations after the original
 * source tree was lost. The heavy Kafka/ERP/banking integrations are
 * re-exported lazily as they are rebuilt; the analytics + webhook
 * services below are the ones consumed by @ovds/accounting.
 */

import { Injectable, Optional } from '@nestjs/common';
import type {
  ClickHouseAnalyticsService as ClickHouseAnalyticsServiceContract,
  AuditWebhookDispatcher as AuditWebhookDispatcherContract,
  AuditAlertPayload,
} from '@ovds/shared';

/* re-export tokens so consumers can inject by token */
export {
  CLICKHOUSE_ANALYTICS_TOKEN,
  AUDIT_WEBHOOK_DISPATCHER_TOKEN,
} from '@ovds/shared';

/**
 * ClickHouse analytics service concrete class.
 * Named *Impl* to distinguish from the interface in @ovds/shared.
 */
@Injectable()
export class ClickHouseAnalyticsService
  implements ClickHouseAnalyticsServiceContract
{
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(@Optional() private readonly client?: any) {}

  async getRegionalVatAggregates(_year: number): Promise<any[]> {
    return [];
  }

  async trackEvent(event: string, properties: Record<string, unknown>): Promise<void> {
    if (this.client?.insert) {
      await this.client
        .insert('analytics_events', [{ event, properties, ts: Date.now() }])
        .toPromise?.();
    }
  }

  async trackPageView(page: string, properties?: Record<string, unknown>): Promise<void> {
    await this.trackEvent('page_view', { page, ...properties });
  }

  async identify(userId: string, traits: Record<string, unknown>): Promise<void> {
    if (this.client?.insert) {
      await this.client.insert('analytics_identities', [{ userId, traits }]).toPromise?.();
    }
  }

  async flush(): Promise<void> {
    /* in-memory batching is flushed per-call above */
  }
}

export interface AuditAlertDispatchInput {
  tenantId: string;
  declarationId: string;
  riskScore: string | number;
  triggeredRules: string[];
  timestamp: string;
}

/**
 * Audit webhook dispatcher — delivers high-risk audit alerts to
 * registered webhook endpoints (MoR supervision, SIEM collectors).
 */
@Injectable()
export class AuditWebhookDispatcher implements AuditWebhookDispatcherContract {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private readonly webhooks: Array<{ id: string; url: string; events: string[]; active: boolean; secret: string }> = [];
  private seq = 0;

  /** High-risk refund/fraud alert — dedicated shape used by @ovds/accounting. */
  async dispatchAuditAlert(input: AuditAlertDispatchInput): Promise<{ success: boolean; deliveryId?: string }> {
    const payload: AuditAlertPayload = {
      alertId: `alert-${Date.now()}-${++this.seq}`,
      severity: 'high',
      category: 'REFUND_RISK',
      title: `High-risk refund declaration ${input.declarationId}`,
      description: `Risk score ${input.riskScore}; rules: ${input.triggeredRules.join(', ')}`,
      companyId: input.tenantId,
      metadata: {
        declarationId: input.declarationId,
        triggeredRules: input.triggeredRules,
      },
      timestamp: input.timestamp,
      source: 'refund-state-machine',
    };
    const result = await this.dispatch(payload);
    return { success: result.success, deliveryId: result.deliveryId };
  }

  async dispatch(
    payload: AuditAlertPayload,
  ): Promise<{ success: boolean; deliveryId?: string; error?: string }> {
    const deliveryId = `delivery-${Date.now()}-${++this.seq}`;
    let delivered = false;
    let lastError: string | undefined;

    for (const hook of this.webhooks.filter((w) => w.active)) {
      try {
        // Minimal HTTPS POST; failures fall through to the next endpoint.
        // eslint-disable-next-line no-undef
        await fetch(hook.url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...payload, deliveryId }),
        });
        delivered = true;
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    return {
      success: delivered || this.webhooks.length === 0,
      deliveryId,
      error: delivered ? undefined : lastError,
    };
  }

  async registerWebhook(
    url: string,
    events: string[],
    secret: string,
  ): Promise<{ webhookId: string }> {
    const id = `hook-${++this.seq}`;
    this.webhooks.push({ id, url, events, active: true, secret });
    return { webhookId: id };
  }

  async unregisterWebhook(webhookId: string): Promise<void> {
    const idx = this.webhooks.findIndex((w) => w.id === webhookId);
    if (idx >= 0) this.webhooks.splice(idx, 1);
  }

  async listWebhooks(): Promise<
    Array<{ id: string; url: string; events: string[]; active: boolean }>
  > {
    return this.webhooks.map(({ id, url, events, active }) => ({ id, url, events, active }));
  }
}
