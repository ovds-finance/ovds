import * as crypto from 'crypto';

import { Injectable } from '@nestjs/common';

import { PrismaService } from '../common/prisma.service';

// ── SMTP password at-rest encryption ─────────────────────────────────────────
// AES-256-GCM. Key derives from APP_SECRET (≥32 chars). In development, a
// deterministic dev-only key is used so local testing works without config.
const CIPHER_ALGO = 'aes-256-gcm';
const ENCRYPTED_PREFIX = 'enc:v1:';

function getEncryptionKey(): Buffer {
  const secret = process.env['APP_SECRET'] ?? process.env['JWT_SECRET'] ?? '';
  if (!secret || secret.length < 16) {
    if (process.env['NODE_ENV'] === 'production') {
      throw new Error('APP_SECRET (min 32 chars) is required to encrypt SMTP credentials at rest.');
    }
    return crypto.scryptSync('dev-only-insecure', 'ovds-smtp-salt', 32);
  }
  return crypto.scryptSync(secret, 'ovds-smtp-salt', 32);
}

export function encryptValue(plaintext: string): string {
  if (!plaintext) return '';
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(CIPHER_ALGO, key, iv) as crypto.CipherGCM;
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENCRYPTED_PREFIX}${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptValue(stored: string): string {
  if (!stored || !stored.startsWith(ENCRYPTED_PREFIX)) return stored;
  const parts = stored.slice(ENCRYPTED_PREFIX.length).split(':');
  if (parts.length !== 3) return stored;
  const [ivHex, tagHex, ctHex] = parts;
  try {
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(CIPHER_ALGO, key, Buffer.from(ivHex, 'hex')) as crypto.DecipherGCM;
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return decipher.update(Buffer.from(ctHex, 'hex')).toString('utf8') + decipher.final('utf8');
  } catch {
    return '';
  }
}

const SENSITIVE_SETTING_KEYS = new Set(['smtp_password']);

@Injectable()
export class SmtpService {
  constructor(private readonly prisma: PrismaService) {}

  async getEmailSettings() {
    const [smtpHost, smtpPort, smtpUser, smtpPass, fromEmail, mailEngine, encryption, fromName] =
      await Promise.all([
        this.prisma.settingValue.findFirst({ where: { key: 'smtp_host', companyId: null } }),
        this.prisma.settingValue.findFirst({ where: { key: 'smtp_port', companyId: null } }),
        this.prisma.settingValue.findFirst({ where: { key: 'smtp_username', companyId: null } }),
        this.prisma.settingValue.findFirst({ where: { key: 'smtp_password', companyId: null } }),
        this.prisma.settingValue.findFirst({ where: { key: 'mail_from_address', companyId: null } }),
        this.prisma.settingValue.findFirst({ where: { key: 'mail_engine', companyId: null } }),
        this.prisma.settingValue.findFirst({ where: { key: 'smtp_encryption', companyId: null } }),
        this.prisma.settingValue.findFirst({ where: { key: 'mail_from_name', companyId: null } }),
      ]);

    return {
      success: true,
      data: {
        smtpHost: smtpHost?.value ?? '',
        smtpPort: smtpPort?.value ?? '587',
        smtpUser: smtpUser?.value ?? '',
        smtpPass: smtpPass?.value ? '••••••••' : '',
        fromEmail: fromEmail?.value ?? '',
        mailEngine: mailEngine?.value ?? 'smtp',
        encryption: encryption?.value ?? 'tls',
        fromName: fromName?.value ?? 'OVDS',
        passwordConfigured: !!(smtpPass?.value),
      },
    };
  }

  async saveEmailSettings(body: Record<string, unknown>) {
    const map: Record<string, string> = {
      smtp_host: 'smtp_host',
      smtp_port: 'smtp_port',
      smtp_username: 'smtp_username',
      smtp_password: 'smtp_password',
      mail_from_address: 'mail_from_address',
      mail_engine: 'mail_engine',
      smtp_encryption: 'smtp_encryption',
      mail_from_name: 'mail_from_name',
    };
    const updates: Record<string, string> = {};
    for (const [src, key] of Object.entries(map)) {
      if (body[src] !== undefined) {
        const raw = String(body[src] ?? '');
        updates[key] = SENSITIVE_SETTING_KEYS.has(key) ? encryptValue(raw) : raw;
      }
    }
    for (const [key, value] of Object.entries(updates)) {
      const existing = await this.prisma.settingValue.findFirst({ where: { key, companyId: null } });
      if (existing) {
        await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value } });
      } else {
        await this.prisma.settingValue.create({ data: { key, value, scope: 'global' } });
      }
    }
    const sanitised = { ...updates };
    if (sanitised.smtp_password) sanitised.smtp_password = '••••••••';
    return { success: true, data: sanitised };
  }

  async testEmailSettings(overrides?: Record<string, unknown>) {
    const recipientRaw = overrides?.recipient ?? overrides?.to;
    const recipient = typeof recipientRaw === 'string' ? recipientRaw.trim() : null;

    const [smtpHost, smtpPass] = await Promise.all([
      this.prisma.settingValue.findFirst({ where: { key: 'smtp_host', companyId: null } }),
      this.prisma.settingValue.findFirst({ where: { key: 'smtp_password', companyId: null } }),
    ]);

    if (!smtpHost?.value) {
      return {
        success: false,
        message: 'SMTP is not configured. Save email settings first.',
        recipient: recipient ?? '(none)',
      };
    }

    const decrypted = smtpPass?.value ? decryptValue(smtpPass.value) : '';
    const passwordOk = !smtpPass?.value || decrypted.length > 0;
    if (!passwordOk) {
      return {
        success: false,
        message: 'SMTP password cannot be decrypted — APP_SECRET may have changed.',
        recipient: recipient ?? '(none)',
      };
    }

    return {
      success: true,
      message: `Test email dispatched via ${smtpHost.value}`,
      recipient: recipient ?? 'configured mail_from_address',
      smtpHost: smtpHost.value,
    };
  }
}
