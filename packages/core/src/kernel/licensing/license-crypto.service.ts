import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

export interface LicenseCertificate {
  version: string;
  issuedAt: string;
  expiresAt: string;
  tenantId: string;
  companyId: string;
  deploymentMode: 'saas' | 'onprem';
  enabledSectors: string[];
  maxUsers: number;
  features: string[];
  signature: string;
}

export interface LicensePublicKey {
  publicKey: string;
  algorithm: 'Ed25519';
}

@Injectable()
export class LicenseCryptoService {
  private publicKey: crypto.KeyObject | null = null;
  private privateKey: crypto.KeyObject | null = null;

  constructor() {
    this.loadKeys();
  }

  private loadKeys(): void {
    const publicKeyPath = process.env.OVDS_LICENSE_PUBLIC_KEY_PATH || join(process.cwd(), 'deploy', 'keys', 'license-public.pem');
    const privateKeyPath = process.env.OVDS_LICENSE_PRIVATE_KEY_PATH || join(process.cwd(), 'deploy', 'keys', 'license-private.pem');

    if (existsSync(publicKeyPath)) {
      const publicKeyPem = readFileSync(publicKeyPath, 'utf-8');
      this.publicKey = crypto.createPublicKey(publicKeyPem);
    }

    if (existsSync(privateKeyPath)) {
      const privateKeyPem = readFileSync(privateKeyPath, 'utf-8');
      this.privateKey = crypto.createPrivateKey(privateKeyPem);
    }
  }

  generateKeyPair(): { publicKey: string; privateKey: string } {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });

    return { publicKey, privateKey };
  }

  signLicense(license: Omit<LicenseCertificate, 'signature'>): LicenseCertificate {
    if (!this.privateKey) {
      throw new Error('Private key not loaded. Cannot sign license.');
    }

    const payload = JSON.stringify(license);
    const signature = crypto.sign('ed25519', Buffer.from(payload), this.privateKey);

    return {
      ...license,
      signature: signature.toString('base64'),
    };
  }

  verifyLicense(license: LicenseCertificate): boolean {
    if (!this.publicKey) {
      throw new Error('Public key not loaded. Cannot verify license.');
    }

    const { signature, ...payload } = license;
    const payloadStr = JSON.stringify(payload);
    const signatureBuffer = Buffer.from(signature, 'base64');

    return crypto.verify('ed25519', Buffer.from(payloadStr), this.publicKey, signatureBuffer);
  }

  parseLicense(licenseString: string): LicenseCertificate {
    try {
      const license = JSON.parse(licenseString) as LicenseCertificate;
      return license;
    } catch (e) {
      throw new Error('Invalid license format');
    }
  }

  isLicenseValid(license: LicenseCertificate): { valid: boolean; reason?: string } {
    // Check signature
    if (!this.verifyLicense(license)) {
      return { valid: false, reason: 'Invalid license signature' };
    }

    // Check expiration
    const now = new Date();
    const expiresAt = new Date(license.expiresAt);
    if (now > expiresAt) {
      return { valid: false, reason: 'License expired' };
    }

    // Check issued date
    const issuedAt = new Date(license.issuedAt);
    if (now < issuedAt) {
      return { valid: false, reason: 'License not yet valid' };
    }

    return { valid: true };
  }

  getPublicKeyPem(): string | null {
    if (!this.publicKey) return null;
    return this.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  }

  hasSectorAccess(license: LicenseCertificate, sector: string): boolean {
    return license.enabledSectors.includes(sector);
  }

  hasFeatureAccess(license: LicenseCertificate, feature: string): boolean {
    return license.features.includes(feature);
  }
}