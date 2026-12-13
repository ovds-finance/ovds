import { randomBytes } from 'crypto';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  decryptField,
  decryptSensitiveResult,
  encryptField,
  encryptSensitiveData,
  isEncryptedField,
} from './field-crypto';

const KEY = randomBytes(32).toString('base64');

describe('field crypto', () => {
  beforeEach(() => {
    process.env.FIELD_ENCRYPTION_KEY = KEY;
  });

  afterEach(() => {
    delete process.env.FIELD_ENCRYPTION_KEY;
  });

  it('round-trips a value through AES-256-GCM', () => {
    const ct = encryptField('ETB-1000-4821');
    expect(isEncryptedField(ct)).toBe(true);
    expect(ct).not.toContain('4821');
    expect(decryptField(ct)).toBe('ETB-1000-4821');
  });

  it('produces a fresh IV per encryption', () => {
    expect(encryptField('same-plain')).not.toBe(encryptField('same-plain'));
  });

  it('passes legacy plaintext through decryption untouched', () => {
    expect(decryptField('legacy-plain-tin')).toBe('legacy-plain-tin');
    expect(isEncryptedField('legacy')).toBe(false);
  });

  it('rejects tampered ciphertext', () => {
    const ct = encryptField('sensitive');
    const tampered = `${ct.slice(0, -3)}AAA`;
    expect(() => decryptField(tampered)).toThrow();
  });

  it('rejects a wrong key', () => {
    const ct = encryptField('sensitive');
    process.env.FIELD_ENCRYPTION_KEY = randomBytes(32).toString('base64');
    expect(() => decryptField(ct)).toThrow();
  });

  it('fails loudly when no key is configured', () => {
    delete process.env.FIELD_ENCRYPTION_KEY;
    expect(() => encryptField('x')).toThrow(/FIELD_ENCRYPTION_KEY/);
    // Legacy plaintext still readable without a key...
    expect(decryptField('plain')).toBe('plain');
    // ...but ciphertext is not silently returned.
    process.env.FIELD_ENCRYPTION_KEY = KEY;
    const ct = encryptField('x');
    delete process.env.FIELD_ENCRYPTION_KEY;
    expect(() => decryptField(ct)).toThrow(/FIELD_ENCRYPTION_KEY/);
  });

  it('encrypts sensitive keys in create data, including createMany rows', () => {
    const data = encryptSensitiveData({ accountNumber: '123-456', name: 'Main' });
    expect(isEncryptedField(data.accountNumber)).toBe(true);
    expect(data.name).toBe('Main');

    const rows = encryptSensitiveData([{ taxNumber: '00112233' }, { taxNumber: null }]);
    expect(isEncryptedField(rows[0].taxNumber)).toBe(true);
    expect(rows[1].taxNumber).toBeNull();

    // Idempotent: already-encrypted values are not double-encrypted.
    const again = encryptSensitiveData(data);
    expect(decryptField(again.accountNumber)).toBe('123-456');
  });

  it('decrypts sensitive keys nested in query results only', () => {
    const row = {
      id: 'doc-1',
      contact: { id: 'c-1', taxNumber: encryptField('TIN-9'), name: 'Acme' },
      bankAccount: { accountNumber: encryptField('ACC-1') },
      createdAt: new Date('2026-01-01T00:00:00Z'),
    };
    const out = decryptSensitiveResult(row);
    expect(out.contact.taxNumber).toBe('TIN-9');
    expect(out.bankAccount.accountNumber).toBe('ACC-1');
    expect(out.contact.name).toBe('Acme');
    expect(out.createdAt).toBeInstanceOf(Date);
  });
});
