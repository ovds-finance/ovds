import { createHmac, timingSafeEqual } from 'crypto';

import {
  Injectable,
  ExecutionContext,
  BadRequestException,
  ServiceUnavailableException,
  SetMetadata,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';

export const WEBHOOK_PROVIDER_KEY = 'webhook_provider';

/**
 * Declares which provider(s) a webhook route accepts, when the route has a fixed
 * single counterparty and the callback body therefore carries no `provider` field.
 *
 * This keeps an external integration's request contract unchanged while still
 * requiring the caller to prove authenticity with that provider's secret.
 */
export const WebhookProvider = (...providers: string[]) =>
  SetMetadata(WEBHOOK_PROVIDER_KEY, providers);

/**
 * Verifies an HMAC-SHA256 webhook signature of the form
 * `hex(HMAC_SHA256(secret, "<timestamp>.<raw body>"))`.
 *
 * Fails closed. An earlier implementation returned `true` whenever the provider
 * was missing or unrecognised, which meant any caller could skip verification
 * entirely by omitting or misspelling `provider`. Verification is now mandatory
 * for every route this guard protects, and an unconfigured provider is reported
 * as unavailable rather than being waved through.
 */
@Injectable()
export class WebhookVerificationGuard {
  private readonly secrets: Record<string, string>;

  constructor(
    private readonly reflector: Reflector,
    @Optional() private configService?: ConfigService,
  ) {
    this.secrets = {
      chapa: this.configService?.get('CHAPA_SECRET', '') ?? '',
      mobile_money: this.configService?.get('MOBILE_MONEY_API_KEY', '') ?? '',
      eims: this.configService?.get('EIMS_CLIENT_SECRET', '') ?? '',
    };
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();

    const declared: string[] | undefined = this.reflector.getAllAndOverride<string[]>(
      WEBHOOK_PROVIDER_KEY,
      [context.getHandler(), context.getClass()],
    );

    const provider: string | undefined =
      request.params?.provider ||
      request.body?.provider ||
      (declared?.length === 1 ? declared[0] : undefined);

    if (!provider) {
      throw new BadRequestException('Missing webhook provider');
    }

    if (declared && declared.length > 0 && !declared.includes(provider)) {
      throw new BadRequestException(
        `Webhook provider "${provider}" is not accepted on this endpoint`,
      );
    }

    const secret = this.secrets[provider];
    if (!secret) {
      throw new ServiceUnavailableException(
        `Webhook provider "${provider}" is not configured on this deployment`,
      );
    }

    const signature = request.headers['x-webhook-signature'] || request.headers['x-signature'];
    const timestamp = request.headers['x-webhook-timestamp'] || request.headers['x-timestamp'];

    if (!signature || !timestamp) {
      throw new BadRequestException('Missing webhook signature or timestamp');
    }

    const payload = this.getRawBody(request);
    const expectedSignature = this.computeSignature(secret, timestamp, payload);

    if (!this.verifySignature(signature as string, expectedSignature)) {
      throw new BadRequestException('Invalid webhook signature');
    }

    return true;
  }

  private getRawBody(request: any): string {
    if (request.rawBody) {
      return request.rawBody.toString();
    }
    return JSON.stringify(request.body || {});
  }

  private computeSignature(secret: string, timestamp: string, payload: string): string {
    const message = `${timestamp}.${payload}`;
    return createHmac('sha256', secret).update(message).digest('hex');
  }

  private verifySignature(provided: string, expected: string): boolean {
    if (provided.length !== expected.length) {
      return false;
    }
    try {
      return timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
    } catch {
      return false;
    }
  }
}
