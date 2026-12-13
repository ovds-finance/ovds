import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Kafka, Producer } from 'kafkajs';

import { OutboxPublisherPort } from './outbox-relay.service';

// Kafka publisher for the Transactional Outbox relay (SKILL.md §3.2). Lazy-connects
// on first publish; when KAFKA_BROKERS is unset it reports isConfigured() === false
// and the relay cron stays idle instead of fabricating successful publishes.
@Injectable()
export class KafkaPublisherService implements OutboxPublisherPort, OnModuleDestroy {
  private readonly logger = new Logger(KafkaPublisherService.name);
  readonly brokers: string[] = (process.env.KAFKA_BROKERS ?? '')
    .split(',')
    .map((b) => b.trim())
    .filter(Boolean);

  private producer: Producer | null = null;
  private connecting: Promise<Producer> | null = null;

  isConfigured(): boolean {
    return this.brokers.length > 0;
  }

  private async getProducer(): Promise<Producer> {
    if (this.producer) {
      return this.producer;
    }
    this.connecting ??= (async () => {
      const kafka = new Kafka({
        clientId: process.env.KAFKA_CLIENT_ID ?? 'svc-core-ledger',
        brokers: this.brokers,
      });
      const producer = kafka.producer();
      await producer.connect();
      this.producer = producer;
      return producer;
    })();
    return this.connecting;
  }

  async publish(topic: string, key: string, payload: Record<string, unknown>): Promise<void> {
    if (!this.isConfigured()) {
      throw new Error('KAFKA_BROKERS is not configured; cannot publish outbox event.');
    }
    const producer = await this.getProducer();
    await producer.send({ topic, messages: [{ key, value: JSON.stringify(payload) }] });
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.producer?.disconnect();
    } catch (err) {
      this.logger.warn(`Kafka disconnect failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}
