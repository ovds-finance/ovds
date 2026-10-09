/**
 * MailService — SMTP mail sender used by the EIMS notification
 * pipeline (FR-NOT-2: email channel for fiscal documents).
 *
 * Wraps nodemailer. Connection settings come from the environment:
 *   SMTP_HOST, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD,
 *   SMTP_ENCRYPTION (tls | ssl), MAIL_FROM_NAME, MAIL_FROM_ADDRESS
 */
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, SendMailOptions, SentMessageInfo } from 'nodemailer';

export interface MailMessage {
  to: string;
  subject: string;
  html?: string;
  text?: string;
}

@Injectable()
export class MailService {
  constructor(private readonly config: ConfigService) {}

  async sendMail(message: MailMessage): Promise<SentMessageInfo> {
    const encryption = (this.config.get<string>('SMTP_ENCRYPTION') || 'tls').toLowerCase();
    const port = Number(this.config.get<number>('SMTP_PORT') || 587);
    const user =
      this.config.get<string>('SMTP_USERNAME') ?? this.config.get<string>('SMTP_USER');
    const pass =
      this.config.get<string>('SMTP_PASSWORD') ?? this.config.get<string>('SMTP_PASS');
    const fromName = this.config.get<string>('MAIL_FROM_NAME') || 'OVDS';
    const fromAddr = this.config.get<string>('MAIL_FROM_ADDRESS') || 'no-reply@ovds.local';

    const transporter = createTransport({
      host: this.config.get<string>('SMTP_HOST'),
      port,
      secure: encryption === 'ssl' || encryption === 'implicit-ssl',
      auth: user ? { user, pass: pass ?? '' } : undefined,
    });

    return transporter.sendMail({
      from: `${fromName} <${fromAddr}>`,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    } as SendMailOptions);
  }
}
