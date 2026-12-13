import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

// Field-level encryption for PII at rest (SKILL.md §5.3): AES-256-GCM with a
// fresh random IV per value. Ciphertext format: v1:<iv b64>:<tag b64>:<ct b64>.
// The key comes from FIELD_ENCRYPTION_KEY (base64 or hex, must decode to
// exactly 32 bytes). Values without the v1: prefix are legacy plaintext and
// pass through decryption untouched, so pre-encryption rows stay readable;
// encrypting without a configured key fails loudly instead of silently
// storing plaintext.

const PREFIX = 'v1:';
const IV_BYTES = 12;
const KEY_BYTES = 32;

export const SENSITIVE_FIELDS: ReadonlySet<string> = new Set(['accountNumber', 'taxNumber']);

export function isEncryptedField(value: unknown): boolean {
  return typeof value === 'string' && value.startsWith(PREFIX);
}

function fieldKey(): Buffer {
  const raw = process.env.FIELD_ENCRYPTION_KEY;
  if (!raw) {
    throw new Error('FIELD_ENCRYPTION_KEY is not set; refusing to persist sensitive fields unencrypted.');
  }
  const key = raw.length === 64 && /^[0-9a-fA-F]+$/.test(raw)
    ? Buffer.from(raw, 'hex')
    : Buffer.from(raw, 'base64');
  if (key.length !== KEY_BYTES) {
    throw new Error('FIELD_ENCRYPTION_KEY must decode to exactly 32 bytes (base64 or 64-char hex).');
  }
  return key;
}

export function encryptField(plaintext: string): string {
  const key = fieldKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${ct.toString('base64')}`;
}

export function decryptField(value: string): string {
  if (!isEncryptedField(value)) {
    return value;
  }
  const parts = value.split(':');
  if (parts.length !== 4) {
    throw new Error('Malformed field ciphertext.');
  }
  const [, ivB64, tagB64, ctB64] = parts;
  const decipher = createDecipheriv('aes-256-gcm', fieldKey(), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(ctB64, 'base64')), decipher.final()]).toString('utf8');
}

// Encrypts sensitive keys anywhere in a Prisma create/update data payload
// (top level, createMany rows, and nested create/update blocks). Non-string
// or null values are left alone; already encrypted values are not
// re-encrypted; class instances (Date, Decimal) are not traversed.
export function encryptSensitiveData<T>(data: T): T {
  if (Array.isArray(data)) {
    return data.map((item) => encryptSensitiveData(item)) as T;
  }
  if (data === null || typeof data !== 'object' || data instanceof Date) {
    return data;
  }
  const proto: unknown = Object.getPrototypeOf(data);
  if (proto !== Object.prototype && proto !== null) {
    return data;
  }
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    out[key] = SENSITIVE_FIELDS.has(key) && typeof value === 'string' && value.length > 0 && !isEncryptedField(value)
      ? encryptField(value)
      : encryptSensitiveData(value);
  }
  return out as T;
}

// Decrypts sensitive keys anywhere in a query result (entity rows and
// nested includes alike). Plaintext legacy values pass through via
// decryptField. Dates/Decimals/other class instances are not traversed.
export function decryptSensitiveResult<T>(result: T): T {
  if (Array.isArray(result)) {
    return result.map((item) => decryptSensitiveResult(item)) as T;
  }
  if (result === null || typeof result !== 'object') {
    return result;
  }
  if (result instanceof Date) {
    return result;
  }
  const proto: unknown = Object.getPrototypeOf(result);
  if (proto !== Object.prototype && proto !== null) {
    return result;
  }
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(result as Record<string, unknown>)) {
    out[key] = SENSITIVE_FIELDS.has(key) && typeof value === 'string'
      ? decryptField(value)
      : decryptSensitiveResult(value);
  }
  return out as T;
}
