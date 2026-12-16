import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';

export interface EimsDocument {
  id: string;
  type: 'INVOICE' | 'CREDIT_NOTE' | 'DEBIT_NOTE' | 'RECEIPT' | 'FILING';
  content: string;
  timestamp: Date;
  tenantId: string;
  companyId: string;
  irn?: string;
  qrCode?: string;
  signature?: string;
  status: 'DRAFT' | 'SIGNED' | 'SUBMITTED' | 'ACCEPTED' | 'REJECTED';
  retryCount?: number;
}

export interface EimsSigningKey {
  privateKey: string;
  publicKey: string;
  certificateId: string;
  issuedAt: Date;
  expiresAt: Date;
}

export interface MorEimsConfig {
  apiEndpoint: string;
  certificateEndpoint: string;
  clientId: string;
  clientSecret: string;
  environment: 'sandbox' | 'production';
}

const MAX_QUEUE_RETRIES = 5;

@Injectable()
export class MorEimsSignerService {
  private config: MorEimsConfig;
  private signingKey: EimsSigningKey | null = null;
  private offlineQueue: EimsDocument[] = [];

  constructor() {
    this.loadConfig();
    this.loadSigningKey();
    this.loadOfflineQueue();
  }

  private keyPath(): string {
    return process.env.MOR_EIMS_KEY_PATH || join(process.cwd(), 'deploy', 'keys', 'eims-signing-key.json');
  }

  private queuePath(): string {
    return process.env.MOR_EIMS_QUEUE_PATH || join(dirname(this.keyPath()), 'eims-offline-queue.json');
  }

  private loadConfig(): void {
    this.config = {
      apiEndpoint: process.env.MOR_EIMS_API_ENDPOINT || 'https://eims.mor.gov.et/api/v1',
      certificateEndpoint: process.env.MOR_EIMS_CERT_ENDPOINT || 'https://eims.mor.gov.et/cert/v1',
      clientId: process.env.MOR_EIMS_CLIENT_ID || '',
      clientSecret: process.env.MOR_EIMS_CLIENT_SECRET || '',
      environment: (process.env.MOR_EIMS_ENVIRONMENT as 'sandbox' | 'production') || 'sandbox',
    };
  }

  private loadSigningKey(): void {
    const keyPath = this.keyPath();
    if (!existsSync(keyPath)) return;

    try {
      const keyData = JSON.parse(readFileSync(keyPath, 'utf-8'));
      this.signingKey = {
        ...keyData,
        issuedAt: new Date(keyData.issuedAt),
        expiresAt: new Date(keyData.expiresAt),
      };
    } catch {
      this.signingKey = null;
    }
  }

  private loadOfflineQueue(): void {
    const queuePath = this.queuePath();
    if (!existsSync(queuePath)) return;

    try {
      const parsed = JSON.parse(readFileSync(queuePath, 'utf-8'));
      if (Array.isArray(parsed)) {
        this.offlineQueue = parsed.map((doc: EimsDocument) => ({
          ...doc,
          timestamp: new Date(doc.timestamp),
        }));
      }
    } catch {
      this.offlineQueue = [];
    }
  }

  private persistOfflineQueue(): void {
    try {
      const queuePath = this.queuePath();
      mkdirSync(dirname(queuePath), { recursive: true });
      writeFileSync(queuePath, JSON.stringify(this.offlineQueue, null, 2));
    } catch {
      // Persistence is best-effort; the in-memory queue remains authoritative for this process.
    }
  }

  private enqueue(document: EimsDocument): boolean {
    if ((document.retryCount ?? 0) >= MAX_QUEUE_RETRIES) return false;
    if (this.offlineQueue.some(queued => queued.id === document.id)) return false;
    this.offlineQueue.push(document);
    this.persistOfflineQueue();
    return true;
  }

  generateSigningKeyPair(): EimsSigningKey {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });

    const certificateId = crypto.randomUUID();
    const issuedAt = new Date();
    const expiresAt = new Date(issuedAt.getTime() + 365 * 24 * 60 * 60 * 1000); // 1 year

    this.signingKey = {
      privateKey,
      publicKey,
      certificateId,
      issuedAt,
      expiresAt,
    };

    const keyPath = this.keyPath();
    mkdirSync(dirname(keyPath), { recursive: true });
    writeFileSync(keyPath, JSON.stringify(this.signingKey, null, 2), { mode: 0o600 });

    return this.signingKey;
  }

  async signDocument(document: EimsDocument): Promise<EimsDocument> {
    if (!this.signingKey) {
      throw new Error('No signing key available. Generate or load a key first.');
    }

    if (new Date() > this.signingKey.expiresAt) {
      throw new Error('Signing key has expired. Generate a new key.');
    }

    const irn = this.generateIrn(document);
    const canonicalContent = this.createCanonicalContent(document, irn);

    const sign = crypto.createSign('RSA-SHA256');
    sign.update(canonicalContent);
    sign.end();
    const signature = sign.sign(this.signingKey.privateKey, 'base64');

    const qrCodeData = this.generateQrCodeData(document, irn, signature);

    return {
      ...document,
      irn,
      qrCode: qrCodeData,
      signature,
      status: 'SIGNED',
    };
  }

  private generateIrn(document: EimsDocument): string {
    const timestamp = document.timestamp.toISOString().replace(/[-:T]/g, '').slice(0, 14);
    const random = crypto.randomBytes(4).toString('hex').toUpperCase();
    return `${document.tenantId.slice(0, 8)}-${document.type}-${timestamp}-${random}`;
  }

  private createCanonicalContent(document: EimsDocument, irn: string): string {
    return [
      irn,
      document.type,
      document.content,
      document.timestamp.toISOString(),
      document.tenantId,
      document.companyId,
    ].join('|');
  }

  private generateQrCodeData(document: EimsDocument, irn: string, signature: string): string {
    const qrData = {
      irn,
      type: document.type,
      timestamp: document.timestamp.toISOString(),
      tenantId: document.tenantId,
      companyId: document.companyId,
      signature: signature.slice(0, 50) + '...',
    };
    return JSON.stringify(qrData);
  }

  async submitToMor(document: EimsDocument): Promise<{ accepted: boolean; referenceId?: string; errors?: string[] }> {
    if (document.status !== 'SIGNED') {
      throw new Error('Document must be signed before submission');
    }

    if (!this.config.clientId || !this.config.clientSecret) {
      throw new Error('MoR EIMS credentials not configured');
    }

    const isOnline = await this.checkConnectivity();

    if (!isOnline) {
      document.retryCount = (document.retryCount ?? 0) + 1;
      this.enqueue(document);
      return { accepted: false, errors: ['Offline - queued for later submission'] };
    }

    try {
      const response = await this.submitViaHttp(document);
      document.status = response.accepted ? 'ACCEPTED' : 'REJECTED';
      return response;
    } catch (error) {
      document.retryCount = (document.retryCount ?? 0) + 1;
      this.enqueue(document);
      return { accepted: false, errors: [error instanceof Error ? error.message : String(error)] };
    }
  }

  private async checkConnectivity(): Promise<boolean> {
    try {
      await fetch(this.config.apiEndpoint, { method: 'HEAD', signal: AbortSignal.timeout(3000) });
      return true;
    } catch {
      return false;
    }
  }

  private async submitViaHttp(
    document: EimsDocument,
  ): Promise<{ accepted: boolean; referenceId?: string; errors?: string[] }> {
    const response = await fetch(`${this.config.apiEndpoint}/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.config.clientSecret}`,
        'x-client-id': this.config.clientId,
      },
      body: JSON.stringify({
        irn: document.irn,
        type: document.type,
        content: document.content,
        timestamp: document.timestamp.toISOString(),
        tenantId: document.tenantId,
        companyId: document.companyId,
        signature: document.signature,
        qrCode: document.qrCode,
        certificateId: this.signingKey?.certificateId,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`MoR EIMS responded with HTTP ${response.status}`);
    }

    const body = (await response.json().catch(() => ({}))) as {
      accepted?: boolean;
      referenceId?: string;
      errors?: string[];
    };

    return {
      accepted: body.accepted !== false,
      referenceId: body.referenceId,
      errors: body.errors,
    };
  }

  async processOfflineQueue(): Promise<{ processed: number; succeeded: number; failed: number }> {
    const queue = [...this.offlineQueue];
    this.offlineQueue = [];
    this.persistOfflineQueue();

    let succeeded = 0;
    let failed = 0;

    for (const document of queue) {
      try {
        // submitToMor re-queues failures itself (with a retry cap); do not push again here.
        const result = await this.submitToMor(document);
        if (result.accepted) {
          succeeded++;
        } else {
          failed++;
        }
      } catch {
        failed++;
      }
    }

    return { processed: queue.length, succeeded, failed };
  }

  getOfflineQueue(): EimsDocument[] {
    return [...this.offlineQueue];
  }

  clearOfflineQueue(): void {
    this.offlineQueue = [];
    this.persistOfflineQueue();
  }

  async registerCertificate(): Promise<{ certificateId: string; publicKey: string }> {
    if (!this.signingKey) {
      this.generateSigningKeyPair();
    }
    return {
      certificateId: this.signingKey!.certificateId,
      publicKey: this.signingKey!.publicKey,
    };
  }

  validateCertificate(): { valid: boolean; expiresAt: Date; daysRemaining: number } {
    if (!this.signingKey) {
      return { valid: false, expiresAt: new Date(), daysRemaining: 0 };
    }

    const now = new Date();
    const daysRemaining = Math.ceil((this.signingKey.expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    return {
      valid: now < this.signingKey.expiresAt,
      expiresAt: this.signingKey.expiresAt,
      daysRemaining: Math.max(0, daysRemaining),
    };
  }
}
