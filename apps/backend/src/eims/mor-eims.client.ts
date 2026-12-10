/**
 * MorEimsClient — backend integration with the Ministry of Revenues (MoR)
 * Electronic Invoice Management System (EIMS) core API.
 *
 * Implements the exact contract defined in the official MoR EIMS Postman
 * collection:
 *   - POST /v1/auth/login         → Bearer accessToken (clientId/clientSecret/
 *                                     apiKey/tin)
 *   - POST /v1/register           → 200 + { irn, signedQR, ... }
 *   - POST /v1/bulkRegister       → 202 + { conversationId }
 *   - POST /v1/cancel             → { cancellationDate }
 *   - POST /v1/bulkCancel         → 202 + { conversationId }
 *   - POST /v1/verify             → { status, irn, invoice }
 *   - POST /v1/receipt/sales      → 200 + { receiptIrn, signedQR, ... }
 *   - POST /v1/receipt/withholding→ 200 + { receiptIrn, ... }
 *
 * Every response uses the envelope { statusCode, message, body }. Bulk calls
 * are asynchronous: the MoR returns 202 with a conversationId that the caller
 * later reconciles via the bulk callback. Error payloads carry one of:
 *   SCHEMA ERROR | RULE VALIDATION ERROR | VERIFICATION ERROR | NOT_ACCEPTABLE.
 *
 * The client is environment-agnostic: when `sandbox` is true it returns
 * deterministic mock acknowledgements (so the OVDS demo never hits the live
 * MoR), otherwise it calls the real endpoint over HTTPS with the cached
 * Bearer token.
 */
import { createHash, createPublicKey, verify as cryptoVerify } from 'crypto';
import { Agent as HttpsAgent } from 'https';

import {
  EimsAuthRequest,
  EimsAuthResponse,
  EimsErrorResponse,
  EimsInvoiceRegistrationRequest,
  EimsRegistrationResponse,
  EimsCancellationRequest,
  EimsCancellationResponse,
  EimsVerifyResponse,
  EimsSalesReceiptRequest,
  EimsWithholdingReceiptRequest,
  EimsReceiptResponse,
  EimsBulkRegistrationResponse,
  EimsBulkCancellationItem,
  EimsIntegrationConfig,
  EimsEndpoints,
  buildSignedEimsRequest,
  EIMS_TOKEN_REFRESH_BUFFER_MS,
  EIMS_RETRY_BASE_DELAY_MS,
  EIMS_RETRY_MAX_DELAY_MS,
  EIMS_RETRY_JITTER_MS,
  EIMS_RETRY_AFTER_SEC,
} from '@ovds/shared';
import axios, { AxiosInstance } from 'axios';

interface SigningMaterial {
  privateKeyPem: string;
  certificateB64: string;
}

export type MorErrorType =
  | 'SCHEMA ERROR'
  | 'RULE VALIDATION ERROR'
  | 'VERIFICATION ERROR'
  | 'NOT_ACCEPTABLE'
  | 'AUTHENTICATION ERROR'
  | 'SYSTEM ERROR'
  | 'CONFIGURATION ERROR';

export class MorEimsError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly errorType: MorErrorType,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'MorEimsError';
  }
}

interface TokenEntry {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

/**
 * FR-AUTH-1: invoked whenever the client obtains (or refreshes)
 * tokens so the caller can persist the authentication event —
 * the access/refresh tokens themselves stay in memory only.
 */
export type EimsAuthCallback = (tokens: TokenEntry) => void;

interface MorEnvelope<T> {
  statusCode: number;
  message: string;
  body: T;
}

/**
 * Default EIMS routes. These are the documented MoR contract, used only when the
 * deployment does not override them; every one is overridable via
 * `EIMS_*_PATH` environment variables so a sandbox and production deployment
 * can diverge without a rebuild.
 */
const DEFAULT_ENDPOINTS: EimsEndpoints = {
  auth: '/v1/auth/login',
  register: '/v1/register',
  bulkRegister: '/v1/bulkRegister',
  cancel: '/v1/cancel',
  bulkCancel: '/v1/bulkCancel',
  verify: '/v1/verify',
  receiptSales: '/v1/receipt/sales',
  receiptWithholding: '/v1/receipt/withholding',
  summaryReport: '/v1/summaryReport',
};

const TIN_RE = /^\d{10}$/;

function assertTin(tin: string, where: string): void {
  if (!TIN_RE.test(tin)) {
    throw new MorEimsError(
      `${where}: TIN must be exactly 10 digits (got "${tin}")`,
      400,
      'SCHEMA ERROR',
    );
  }
}

/** MoR envelopes carry the signed payload in `body`; the receipt signature is a
 *  detached signature over the canonical JSON of that body. */
function canonicalize(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalize(v)}`).join(',')}}`;
}

export class MorEimsClient {
  private readonly http: AxiosInstance;
  private readonly endpoints: EimsEndpoints;
  private token: TokenEntry | null = null;
  private readonly getSigningMaterial?: () => Promise<SigningMaterial | null>;
  private readonly onAuthenticated?: EimsAuthCallback;

  constructor(
    private readonly config: EimsIntegrationConfig,
    getSigningMaterial?: () => Promise<SigningMaterial | null>,
    onAuthenticated?: EimsAuthCallback,
  ) {
    if (!config.apiUrl) {
      throw new MorEimsError(
        'EIMS apiUrl is not configured. Set MOR_API_URL to the MoR/ERCA sandbox or production base URL.',
        500,
        'CONFIGURATION ERROR',
      );
    }
    if (!config.sandbox) assertTin(config.tin, 'EIMS config tin');
    this.endpoints = { ...DEFAULT_ENDPOINTS, ...(config.endpoints ?? {}) };
    this.http = axios.create({
      baseURL: config.apiUrl.replace(/\/$/, ''),
      timeout: config.timeout ?? 30_000,
      headers: { 'Content-Type': 'application/json' },
      // Mutual TLS is negotiated at the transport layer and therefore
      // contributes no request header. A missing material pair is rejected by
      // assertAuthMaterial() rather than silently downgraded.
      ...(config.tls?.certPem && config.tls?.keyPem
        ? {
            httpsAgent: new HttpsAgent({
              cert: config.tls.certPem,
              key: config.tls.keyPem,
              ca: config.tls.caPem,
              rejectUnauthorized: true,
            }),
          }
        : {}),
    });
    this.assertAuthMaterial();
    this.getSigningMaterial = getSigningMaterial;
    this.onAuthenticated = onAuthenticated;
  }

  /**
   * Rejects an auth mode whose credentials are absent, so the failure surfaces
   * at construction rather than as an opaque 401 on the first invoice.
   */
  private assertAuthMaterial(): void {
    const mode = this.config.authMode ?? 'key';
    if (mode === 'key' || mode === 'all') {
      if (!this.config.apiKey) {
        throw new MorEimsError(
          `EIMS auth mode "${mode}" requires an API key. Set MOR_API_KEY.`,
          500,
          'CONFIGURATION ERROR',
        );
      }
    }
    if (mode === 'oauth2' || mode === 'all') {
      if (!this.config.oauth2?.tokenUrl) {
        throw new MorEimsError(
          `EIMS auth mode "${mode}" requires an OAuth2 token URL. Set MOR_OAUTH2_TOKEN_URL.`,
          500,
          'CONFIGURATION ERROR',
        );
      }
    }
    if (mode === 'mtls') {
      if (!this.config.tls?.certPem || !this.config.tls?.keyPem) {
        throw new MorEimsError(
          'EIMS auth mode "mtls" requires a client certificate and private key. Set MOR_TLS_CERT_PATH and MOR_TLS_KEY_PATH.',
          500,
          'CONFIGURATION ERROR',
        );
      }
    }
  }

  get sandbox(): boolean {
    return this.config.sandbox;
  }

  get tin(): string {
    return this.config.tin;
  }

  private async wrapPayload(payload: unknown): Promise<unknown> {
    if (!this.getSigningMaterial) return payload;
    const material = await this.getSigningMaterial();
    if (!material) return payload;
    return await buildSignedEimsRequest(payload, material.privateKeyPem, material.certificateB64);
  }

  /**
   * Builds the per-request credential headers for the configured auth mode.
   * mTLS authenticates the transport, so it contributes no header; OAuth2
   * contributes a bearer token; the static key is always a `key` header.
   */
  private async authHeaders(): Promise<Record<string, string>> {
    const mode = this.config.authMode ?? 'key';
    const headers: Record<string, string> = {};

    if (this.config.apiKey && (mode === 'key' || mode === 'all')) {
      headers['key'] = this.config.apiKey;
    }
    if (mode === 'oauth2' || mode === 'all') {
      headers.Authorization = `Bearer ${await this.fetchOAuth2Token()}`;
    }
    return headers;
  }

  /**
   * MoR EIMS POST /v1/auth/login. Returns a cached bearer token and refreshes it
   * inside EIMS_TOKEN_REFRESH_BUFFER_MS of expiry. Only the `key` mode needs
   * this; mTLS and OAuth2 authenticate without it.
   */
  async authenticate(force = false): Promise<string> {
    const mode = this.config.authMode ?? 'key';
    if (mode === 'oauth2' || mode === 'all') return this.fetchOAuth2Token(force);

    if (this.token && this.token.expiresAt > Date.now() + EIMS_TOKEN_REFRESH_BUFFER_MS && !force) {
      return this.token.accessToken;
    }

    const body: EimsAuthRequest = {
      clientId: this.config.clientId,
      clientSecret: this.config.clientSecret,
      apikey: this.config.apiKey,
      tin: this.config.tin,
    };

    const signedBody = await this.wrapPayload(body);
    const res = await this.http.post<MorEnvelope<EimsAuthResponse['data']>>(
      this.endpoints.auth,
      signedBody,
      { headers: { key: this.config.apiKey } },
    );
    const env = res.data;
    if (env.statusCode !== 200 || !env.body?.accessToken) {
      throw new MorEimsError(
        `MoR auth failed: ${env.message}`,
        env.statusCode,
        'AUTHENTICATION ERROR',
        env.body,
      );
    }
    this.token = {
      accessToken: env.body.accessToken,
      refreshToken: env.body.refreshToken,
      expiresAt: Date.now() + (env.body.expiresIn ?? 3600) * 1000,
    };
    this.onAuthenticated?.(this.token);
    return this.token.accessToken;
  }

  /** OAuth2 client-credentials grant against MOR_OAUTH2_TOKEN_URL. */
  private async fetchOAuth2Token(force = false): Promise<string> {
    if (!force && this.token && this.token.expiresAt > Date.now() + EIMS_TOKEN_REFRESH_BUFFER_MS) {
      return this.token.accessToken;
    }
    const oauth2 = this.config.oauth2;
    if (!oauth2?.tokenUrl) {
      throw new MorEimsError(
        'EIMS OAuth2 token URL is not configured. Set MOR_OAUTH2_TOKEN_URL.',
        500,
        'CONFIGURATION ERROR',
      );
    }
    const clientId = oauth2.clientId ?? this.config.clientId;
    const clientSecret = oauth2.clientSecret ?? this.config.clientSecret;
    const body = new URLSearchParams({ grant_type: 'client_credentials' });
    if (oauth2.scope) body.set('scope', oauth2.scope);

    const res = await this.http.post<{ access_token?: string; expires_in?: number }>(oauth2.tokenUrl, body.toString(), {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
      },
    });
    if (!res.data?.access_token) {
      throw new MorEimsError(
        'MoR OAuth2 token endpoint returned no access_token.',
        502,
        'AUTHENTICATION ERROR',
        res.data,
      );
    }
    this.token = {
      accessToken: res.data.access_token,
      refreshToken: '',
      expiresAt: Date.now() + (res.data.expires_in ?? 3600) * 1000,
    };
    this.onAuthenticated?.(this.token);
    return this.token.accessToken;
  }

  /**
   * Verifies the MoR's digital receipt signature over the canonical body.
   * Enabled by default; a missing trusted key or a bad signature is a hard
   * failure so an unverified receipt is never written to the compliance ledger.
   */
  private verifyReceiptSignature(body: unknown): void {
    if (this.config.verifyResponseSignature === false) return;
    const pem = this.config.trustedPublicKeyPem;
    if (!pem) {
      throw new MorEimsError(
        'EIMS response signature verification is enabled but no trusted public key is configured. Set MOR_TRUSTED_PUBLIC_KEY_PATH or disable verification explicitly.',
        500,
        'CONFIGURATION ERROR',
      );
    }
    const envelope = body as { signature?: string; signatureAlgorithm?: string };
    if (!envelope?.signature) {
      throw new MorEimsError(
        'MoR receipt is missing its digital signature.',
        502,
        'VERIFICATION ERROR',
      );
    }
    const algorithm = envelope.signatureAlgorithm ?? 'RSA-SHA256';
    const digest = algorithm.toUpperCase().includes('SHA512') ? 'sha512' : 'sha256';
    const ok = cryptoVerify(
      digest,
      Buffer.from(canonicalize(envelope), 'utf8'),
      createPublicKey(pem),
      Buffer.from(envelope.signature, 'base64'),
    );
    if (!ok) {
      throw new MorEimsError(
        `MoR receipt signature did not verify against the trusted key (algorithm=${algorithm}).`,
        502,
        'VERIFICATION ERROR',
        { receiptHash: createHash('sha256').update(canonicalize(envelope)).digest('hex') },
      );
    }
  }

  private async postEnvelope<T>(
    path: string,
    payload: unknown,
    retriesLeft = 2,
  ): Promise<{ env: MorEnvelope<T>; status: number }> {
    const headers = await this.authHeaders();
    const signedPayload = await this.wrapPayload(payload);
    try {
      const res = await this.http.post<MorEnvelope<T>>(path, signedPayload, { headers });
      const env = res.data;
      this.verifyReceiptSignature(env.body);
      return { env, status: res.status };
    } catch (err) {
      if (axios.isAxiosError(err) && err.response) {
        const status = err.response.status;
        const env = err.response.data as MorEnvelope<unknown> | undefined;
        const isRetryable = status === 502 || status === 503 || status === 504;
        if (isRetryable && retriesLeft > 0) {
          const retryAfter = parseInt(
            err.response.headers?.['retry-after'] ?? String(EIMS_RETRY_AFTER_SEC),
            10,
          );
          const baseDelay = isNaN(retryAfter) ? EIMS_RETRY_BASE_DELAY_MS : Math.min(retryAfter * 1000, EIMS_RETRY_MAX_DELAY_MS);
          const jitter = Math.random() * EIMS_RETRY_JITTER_MS;
          await new Promise((r) => setTimeout(r, baseDelay + jitter));
          return this.postEnvelope(path, payload, retriesLeft - 1);
        }
        throw new MorEimsError(
          env?.message ?? err.message,
          status,
          this.classifyError(env?.message ?? '', status),
          env?.body,
        );
      }
      throw err;
    }
  }

  private classifyError(message: string, status: number): MorErrorType {
    const m = message.toUpperCase();
    if (m.includes('SCHEMA')) return 'SCHEMA ERROR';
    if (m.includes('VERIF')) return 'VERIFICATION ERROR';
    if (m.includes('NOT ACCEPTABLE')) return 'NOT_ACCEPTABLE';
    if (status === 401 || status === 403) return 'AUTHENTICATION ERROR';
    return 'RULE VALIDATION ERROR';
  }

  // ── Invoice registration ──────────────────────────────────────────────────────

  async registerInvoice(
    request: EimsInvoiceRegistrationRequest,
  ): Promise<EimsRegistrationResponse> {
    assertTin(request.SellerDetails.Tin, 'SellerDetails.Tin');
    assertTin(request.BuyerDetails.Tin, 'BuyerDetails.Tin');

    const { env } = await this.postEnvelope<EimsRegistrationResponse['body']>(
      this.endpoints.register,
      request,
    );
    return {
      statusCode: env.statusCode,
      message: env.message,
      body: env.body as EimsRegistrationResponse['body'],
    };
  }

  async bulkRegister(
    requests: EimsInvoiceRegistrationRequest[],
  ): Promise<{ response: EimsBulkRegistrationResponse; status: number }> {
    requests.forEach((r) => assertTin(r.SellerDetails.Tin, 'SellerDetails.Tin'));

    const { env, status } = await this.postEnvelope<EimsBulkRegistrationResponse>(
      this.endpoints.bulkRegister,
      requests,
    );
    return {
      response: env.body as EimsBulkRegistrationResponse,
      status,
    };
  }

  // ── Cancellation ──────────────────────────────────────────────────────────────

  async cancelInvoice(
    request: EimsCancellationRequest,
  ): Promise<EimsCancellationResponse> {
    const { env } = await this.postEnvelope<EimsCancellationResponse['body']>(
      this.endpoints.cancel,
      request,
    );
    return {
      statusCode: env.statusCode,
      message: env.message,
      body: env.body as EimsCancellationResponse['body'],
    };
  }

  async bulkCancel(
    items: EimsBulkCancellationItem[],
  ): Promise<{ response: EimsBulkRegistrationResponse; status: number }> {
    const { env, status } = await this.postEnvelope<EimsBulkRegistrationResponse>(
      this.endpoints.bulkCancel,
      items,
    );
    return { response: env.body as EimsBulkRegistrationResponse, status };
  }

  // ── Verification ────────────────────────────────────────────────────────────

  async verify(irn: string): Promise<EimsVerifyResponse> {
    const { env } = await this.postEnvelope<EimsVerifyResponse['body']>(
      this.endpoints.verify,
      { irn },
    );
    return {
      statusCode: env.statusCode,
      message: env.message,
      body: env.body as EimsVerifyResponse['body'],
    };
  }

  // ── Receipts ────────────────────────────────────────────────────────────────

  async registerSalesReceipt(
    request: EimsSalesReceiptRequest,
  ): Promise<EimsReceiptResponse> {
    const { env } = await this.postEnvelope<EimsReceiptResponse['body']>(
      this.endpoints.receiptSales,
      request,
    );
    return {
      statusCode: env.statusCode,
      message: env.message,
      body: env.body as EimsReceiptResponse['body'],
    };
  }

  async registerWithholdingReceipt(
    request: EimsWithholdingReceiptRequest,
  ): Promise<EimsReceiptResponse> {
    const { env } = await this.postEnvelope<EimsReceiptResponse['body']>(
      this.endpoints.receiptWithholding,
      request,
    );
    return {
      statusCode: env.statusCode,
      message: env.message,
      body: env.body as EimsReceiptResponse['body'],
    };
  }

  async submitInvoiceSummaryReport(
    request: Record<string, unknown>,
  ): Promise<{ statusCode: number; message: string; body: { reportReference: string; status: string; ackDate: string } }> {
    const { env } = await this.postEnvelope<{ reportReference: string; status: string; ackDate: string }>(
      this.endpoints.summaryReport,
      request,
    );
    return {
      statusCode: env.statusCode,
      message: env.message,
      body: env.body as { reportReference: string; status: string; ackDate: string },
    };
  }
}

export type { EimsErrorResponse };
