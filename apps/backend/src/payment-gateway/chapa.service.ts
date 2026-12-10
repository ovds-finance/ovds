/**
 * ChapaService
 *
 * Wraps the Chapa payment gateway (https://chapa.co), Ethiopia's leading
 * payment aggregator.  One Chapa checkout surfaces Telebirr, CBE Birr, Amole,
 * Awash Pay, Dashen Pay, HelloCash, M-Pesa ET, and bank EFT — so this single
 * service handles all sub-channels in the OVDS PaymentGateway UI list.
 *
 * Environment variables required:
 *   CHAPA_SECRET_KEY   – Secret key from Chapa dashboard (starts with CHASECK_)
 *   CHAPA_BASE_URL     – Optional; defaults to https://api.chapa.co/v1
 *   CHAPA_WEBHOOK_SECRET – Optional; used to verify incoming webhook signatures
 */
import * as crypto from 'crypto';

import { HttpService } from '@nestjs/axios';
import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

import {
  ChapaInitiateRequestDto,
  ChapaInitiateResponseDto,
  ChapaPaymentStatus,
  ChapaVerifyResponseDto,
  ChapaWebhookDto,
} from './dto/chapa.dto';

@Injectable()
export class ChapaService {
  private readonly logger = new Logger(ChapaService.name);
  private readonly secretKey: string;
  private readonly baseUrl: string;
  private readonly webhookSecret: string;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {
    this.secretKey    = this.configService.get<string>('CHAPA_SECRET_KEY', '');
    this.baseUrl      = this.configService.get<string>('CHAPA_BASE_URL', 'https://api.chapa.co/v1');
    this.webhookSecret = this.configService.get<string>('CHAPA_WEBHOOK_SECRET', '');
  }

  // ── Configuration guard ───────────────────────────────────────────────────

  private assertConfigured(): void {
    if (!this.secretKey) {
      throw new HttpException(
        'Chapa payment gateway is not configured — set CHAPA_SECRET_KEY in environment',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  // ── Initiate a Chapa checkout session ─────────────────────────────────────

  async initiatePayment(dto: ChapaInitiateRequestDto): Promise<ChapaInitiateResponseDto> {
    this.assertConfigured();

    // Chapa uses tx_ref as the unique order reference.
    // We embed the invoice/bill UUID so the webhook can resolve it back.
    const txRef = `OVDS-${dto.transactionId}`;

    const payload = {
      amount:        dto.amount.toFixed(2),
      currency:      'ETB',
      phone_number:  dto.customerPhone,
      first_name:    dto.firstName,
      last_name:     dto.lastName,
      email:         dto.email,
      tx_ref:        txRef,
      callback_url:  `${this.configService.get('API_URL', '')}/payments/chapa/webhook`,
      return_url:    dto.returnUrl ?? `${this.configService.get('WEB_URL', '')}/dashboard?payment=success`,
      customization: {
        title:       dto.title       ?? 'OVDS Invoice Payment',
        description: dto.description ?? 'Payment via OVDS platform',
      },
      ...(dto.subChannel ? { payment_method: dto.subChannel } : {}),
    };

    try {
      const response = await firstValueFrom(
        this.httpService.post(`${this.baseUrl}/transaction/initialize`, payload, {
          headers: {
            Authorization:  `Bearer ${this.secretKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 30_000,
        }),
      );

      const body = response.data;

      if (body?.status === 'success' && body?.data?.checkout_url) {
        this.logger.log(`Chapa checkout created: ${txRef} → ${body.data.checkout_url}`);
        return {
          success:       true,
          transactionId: dto.transactionId,
          txRef,
          checkoutUrl:   body.data.checkout_url,
          message:       body.message ?? 'Checkout session created',
        };
      }

      throw new HttpException(
        body?.message ?? 'Chapa payment initiation returned unexpected response',
        HttpStatus.BAD_GATEWAY,
      );
    } catch (err: any) {
      if (err instanceof HttpException) throw err;
      this.logger.error(`Chapa initiation failed: ${err.message}`);
      throw new HttpException(
        'Failed to connect to Chapa payment gateway',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  // ── Verify a transaction (poll status) ───────────────────────────────────

  async verifyTransaction(txRef: string): Promise<ChapaVerifyResponseDto> {
    this.assertConfigured();

    try {
      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/transaction/verify/${encodeURIComponent(txRef)}`, {
          headers: {
            Authorization: `Bearer ${this.secretKey}`,
          },
          timeout: 15_000,
        }),
      );

      const data = response.data?.data;

      // Extract the original transactionId that was embedded in the tx_ref
      const transactionId = txRef.startsWith('OVDS-') ? txRef.slice(5) : txRef;

      return {
        transactionId,
        status:    data?.status as ChapaPaymentStatus ?? ChapaPaymentStatus.PENDING,
        amount:    Number(data?.amount ?? 0),
        currency:  data?.currency ?? 'ETB',
        reference: data?.reference ?? undefined,
        paidAt:    data?.created_at ?? undefined,
      };
    } catch (err: any) {
      if (err instanceof HttpException) throw err;
      this.logger.error(`Chapa verification failed for ${txRef}: ${err.message}`);
      throw new HttpException(
        'Failed to verify payment with Chapa',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  // ── Webhook signature verification ───────────────────────────────────────

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    if (!this.webhookSecret) {
      this.logger.warn('CHAPA_WEBHOOK_SECRET not set — skipping signature verification');
      return true; // permissive until secret is configured
    }
    const expected = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(rawBody)
      .digest('hex');
    try {
      return crypto.timingSafeEqual(
        Buffer.from(expected, 'hex'),
        Buffer.from(signature, 'hex'),
      );
    } catch {
      return false;
    }
  }

  // ── Map Chapa status to OVDS internal status ──────────────────────────────

  mapStatusToInternal(chapaStatus: string): string {
    const map: Record<string, string> = {
      success:   'COMPLETED',
      failed:    'FAILED',
      cancelled: 'CANCELLED',
      expired:   'EXPIRED',
      pending:   'PENDING',
    };
    return map[chapaStatus?.toLowerCase()] ?? 'PENDING';
  }

  // ── Handle verified webhook payload ──────────────────────────────────────

  parseWebhookPayload(webhook: ChapaWebhookDto): {
    transactionId: string;
    txRef: string;
    status: string;
    amount: number;
    currency: string;
    reference?: string;
    paidAt?: string;
  } {
    const transactionId = webhook.tx_ref.startsWith('OVDS-')
      ? webhook.tx_ref.slice(5)
      : webhook.tx_ref;

    return {
      transactionId,
      txRef:     webhook.tx_ref,
      status:    this.mapStatusToInternal(webhook.status),
      amount:    Number(webhook.amount),
      currency:  webhook.currency ?? 'ETB',
      reference: webhook.reference ?? undefined,
      paidAt:    webhook.created_at ?? new Date().toISOString(),
    };
  }
}
