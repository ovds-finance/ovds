/**
 * AfroMessageClient — SMS delivery via AfroMessage API.
 *
 * Implements the AfroMessage HTTP API for sending SMS notifications.
 * Used by NotificationService for EIMS fiscal event notifications.
 */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';

export interface AfroMessageConfig {
  apiUrl: string;
  apiKey: string;
  senderId: string;
  timeout: number;
}

export interface SendSmsRequest {
  to: string;
  message: string;
  senderId?: string;
}

export interface SendSmsResponse {
  success: boolean;
  messageId?: string;
  statusCode?: number;
  error?: string;
}

@Injectable()
export class AfroMessageClient {
  private readonly logger = new Logger(AfroMessageClient.name);
  private readonly http: AxiosInstance;
  private readonly config: AfroMessageConfig;

  constructor(private readonly configService: ConfigService) {
    this.config = {
      apiUrl: configService.get<string>('AFROMESSAGE_API_URL') ?? 'https://api.afromessage.com/api',
      apiKey: configService.get<string>('AFROMESSAGE_API_KEY') ?? '',
      senderId: configService.get<string>('AFROMESSAGE_SENDER_ID') ?? 'OVDS',
      timeout: configService.get<number>('AFROMESSAGE_TIMEOUT_MS') ?? 10_000,
    };

    if (!this.config.apiKey) {
      this.logger.warn('AFROMESSAGE_API_KEY not configured; SMS notifications will fail silently');
    }

    this.http = axios.create({
      baseURL: this.config.apiUrl.replace(/\/$/, ''),
      timeout: this.config.timeout,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.config.apiKey}`,
      },
    });
  }

  /**
   * Send a single SMS message.
   * @param to - Recipient phone number in international format (e.g., +251912345678)
   * @param message - SMS content (max 160 chars for single segment)
   * @param senderId - Optional override for sender ID
   */
  async sendSms(to: string, message: string, senderId?: string): Promise<SendSmsResponse> {
    if (!this.config.apiKey) {
      return { success: false, error: 'AfroMessage API key not configured' };
    }

    const normalizedTo = this.normalizePhoneNumber(to);
    if (!normalizedTo) {
      return { success: false, error: `Invalid phone number: ${to}` };
    }

    try {
      const response = await this.http.post<{
        success: boolean;
        messageId?: string;
        data?: { messageId: string };
      }>('/send', {
        to: normalizedTo,
        message,
        senderId: senderId ?? this.config.senderId,
      });

      if (response.data.success || response.data.data?.messageId) {
        const messageId = response.data.messageId ?? response.data.data?.messageId;
        this.logger.log(`SMS sent to ${normalizedTo}: ${messageId}`);
        return { success: true, messageId, statusCode: response.status };
      }

      this.logger.error(`AfroMessage send failed: ${JSON.stringify(response.data)}`);
      return { success: false, error: 'AfroMessage API returned error', statusCode: response.status };
    } catch (err) {
      if (axios.isAxiosError(err) && err.response) {
        const msg = `AfroMessage HTTP ${err.response.status}: ${JSON.stringify(err.response.data)}`;
        this.logger.error(msg);
        return { success: false, error: msg, statusCode: err.response.status };
      }
      const msg = `AfroMessage send error: ${String(err)}`;
      this.logger.error(msg);
      return { success: false, error: msg };
    }
  }

  /**
   * Send bulk SMS to multiple recipients.
   * AfroMessage bulk endpoint accepts array of messages.
   */
  async sendBulkSms(messages: SendSmsRequest[]): Promise<SendSmsResponse[]> {
    if (!this.config.apiKey) {
      return messages.map(() => ({ success: false, error: 'AfroMessage API key not configured' }));
    }

    const validMessages = messages
      .map((m) => ({ ...m, to: this.normalizePhoneNumber(m.to) }))
      .filter((m) => m.to);

    if (validMessages.length === 0) {
      return messages.map(() => ({ success: false, error: 'No valid phone numbers' }));
    }

    try {
      const response = await this.http.post<{
        success: boolean;
        data?: Array<{ messageId: string; to: string }>;
      }>('/send/bulk', {
        messages: validMessages.map((m) => ({
          to: m.to,
          message: m.message,
          senderId: m.senderId ?? this.config.senderId,
        })),
      });

      if (response.data.success && response.data.data) {
        const results = new Map(response.data.data.map((d) => [d.to, d.messageId]));
        return messages.map((m) => {
          const normalizedTo = this.normalizePhoneNumber(m.to);
          const messageId = normalizedTo ? results.get(normalizedTo) : undefined;
          return { success: !!messageId, messageId };
        });
      }

      return messages.map(() => ({ success: false, error: 'Bulk send failed' }));
    } catch (err) {
      this.logger.error(`AfroMessage bulk send error: ${String(err)}`);
      return messages.map(() => ({ success: false, error: String(err) }));
    }
  }

  /**
   * Normalize Ethiopian phone numbers to +251XXXXXXXXX format.
   * Accepts: 09XXXXXXXX, 2519XXXXXXXX, +2519XXXXXXXX, 0912XXXXXX, etc.
   */
  private normalizePhoneNumber(phone: string): string | null {
    const digits = phone.replace(/\D/g, '');

    // Ethiopian mobile: starts with 9 and is 9 digits after country code
    // 09XXXXXXXXX -> +2519XXXXXXXXX (12 digits total)
    // 2519XXXXXXXXX -> +2519XXXXXXXXX (12 digits)
    // +2519XXXXXXXXX -> +2519XXXXXXXXX (13 digits with +)

    if (digits.startsWith('251') && digits.length === 12) {
      return `+${digits}`;
    }
    if (digits.startsWith('0') && digits.length === 10 && digits[1] === '9') {
      return `+251${digits.slice(1)}`;
    }
    if (digits.startsWith('9') && digits.length === 9) {
      return `+251${digits}`;
    }
    if (phone.startsWith('+251') && phone.length === 13) {
      return phone;
    }

    this.logger.warn(`Unable to normalize phone number: ${phone}`);
    return null;
  }

  /**
   * Health check - verify API connectivity.
   */
  async healthCheck(): Promise<boolean> {
    if (!this.config.apiKey) return false;
    try {
      // AfroMessage doesn't have a standard health endpoint; try a low-cost call
      await this.http.get('/balance', { timeout: 5_000 });
      return true;
    } catch {
      return false;
    }
  }
}