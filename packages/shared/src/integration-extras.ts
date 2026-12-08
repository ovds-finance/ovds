export const CLICKHOUSE_ANALYTICS_TOKEN = 'CLICKHOUSE_ANALYTICS_TOKEN';
export const AUDIT_WEBHOOK_DISPATCHER_TOKEN = 'AUDIT_WEBHOOK_DISPATCHER_TOKEN';

export interface ClickHouseAnalyticsService {
  trackEvent(event: string, properties: Record<string, unknown>): Promise<void>;
  trackPageView(page: string, properties?: Record<string, unknown>): Promise<void>;
  identify(userId: string, traits: Record<string, unknown>): Promise<void>;
  flush(): Promise<void>;
}

export interface AuditAlertPayload {
  alertId: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: string;
  title: string;
  description: string;
  companyId: string;
  userId?: string;
  metadata: Record<string, unknown>;
  timestamp: string;
  source: string;
}

export interface AuditWebhookDispatcher {
  dispatch(payload: AuditAlertPayload): Promise<{ success: boolean; deliveryId?: string; error?: string }>;
  registerWebhook(url: string, events: string[], secret: string): Promise<{ webhookId: string }>;
  unregisterWebhook(webhookId: string): Promise<void>;
  listWebhooks(): Promise<Array<{ id: string; url: string; events: string[]; active: boolean }>>;
}
