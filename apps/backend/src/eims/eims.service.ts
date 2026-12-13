/**
 * EimsService — backend orchestration for MoR EIMS invoice/receipt submission.
 *
 * Responsibilities:
 *   1. Transform OVDS request shapes into the MoR EIMS JSON schema.
 *   2. Call the MoR core API via MorEimsClient (handling the envelope,
 *      auth/token lifecycle, bulk conversationId, and error categories).
 *   3. Persist every attempt in the EimsRegistration / EimsReceipt /
 *      EimsBulkJob tables so submissions are auditable AND idempotent:
 *        - invoiceId is unique per EimsRegistration → a second register for
 *          the same invoice updates the existing row instead of creating a
 *          duplicate IRN.
 *        - bulk jobs are keyed by the MoR conversationId.
 *
 * Submission endpoints are RBAC-guarded at the controller (ADMIN/FINANCE to
 * submit, ADMIN to cancel) so a low-privilege user can never file to the MoR.
 */
import { readFileSync } from 'fs';

import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@ovds/database';
import {
  EimsInvoiceRegistrationRequest,
  EimsSalesReceiptRequest,
  EimsWithholdingReceiptRequest,
  EimsCancellationRequest,
  EimsBulkCancellationItem,
  EimsIntegrationConfig,
  MOR_BSP_CHECKLIST,
  MOR_ONBOARDING_CHECKLIST,
  verifyMoRInvoiceSignature,
  INSA_COMPLIANCE_CHECKLIST,
  getInsaComplianceSummary,
  EIMS_BULK_JOBS_LIMIT,
  EIMS_REGISTRATIONS_LIMIT,
    EIMS_BSP_REPORT_LIMIT,
    EIMS_RECEIPTS_LIMIT,
  EIMS_TIMEOUT_MS,
  EimsAuthMode,
  EimsTlsMaterial,
  EimsRegistrationResponse,
  toMorTimestamp,
} from '@ovds/shared';

import { PrismaService } from '../common/prisma.service';

import { EimsCertificateService } from './eims-certificate.service';
import { EimsDataRegistryService } from './eims-data-registry.service';
import {
  mapInvoiceToMorRequest,
  MorMappingDefaults,
  OVDSInvoiceLike,
} from './eims-invoice.mapper';
import {
  RegisterInvoiceDto,
  CancelInvoiceDto,
  VerifyInvoiceDto,
  BulkRegisterDto,
  BulkCancelDto,
  SalesReceiptDto,
  WithholdingReceiptDto,
  RegisterSourceSystemDto,
  RegisterInvoiceInputDto,
  SubmitInvoiceSummaryReportDto,
  BulkCallbackItem,
  normalizePaymentMode,
} from './eims.dto';
import { MorEimsClient, MorEimsError } from './mor-eims.client';
import { NotificationService } from './notification/notification.service';
import { EimsCyberAuditService } from './eims-cyber-audit.service';
import { EimsComplianceService } from './eims-compliance.service';

@Injectable()
export class EimsService {
  private readonly logger = new Logger(EimsService.name);
  /**
   * One MoR client per company. The client caches the Bearer token and the
   * per-company signing material (INSA certificate + private key), so a single
   * tenant can never accidentally sign with another tenant's certificate.
   */
  private readonly clients = new Map<string, MorEimsClient>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly certificates: EimsCertificateService,
    private readonly registry: EimsDataRegistryService,
    private readonly notifications: NotificationService,
    private readonly cyberAudit: EimsCyberAuditService,
    private readonly compliance: EimsComplianceService,
  ) {}

  /** Resolve (or lazily build) the MoR client bound to a company. */
  private getClient(companyId: string): MorEimsClient {
    const existing = this.clients.get(companyId);
    if (existing) return existing;
    const client = this.buildClient(companyId);
    this.clients.set(companyId, client);
    return client;
  }

  /** Build the MoR client from environment / config, scoped to a company. */
  private buildClient(companyId: string): MorEimsClient {
    const cfg = this.config;
    const apiUrl = cfg?.get<string>('EIMS_API_URL');
    const sandboxExplicit = cfg?.get<string>('EIMS_SANDBOX');
    const sandbox = sandboxExplicit === 'true' || sandboxExplicit === '1';

    if (!apiUrl && !sandbox) {
      this.logger.warn(`EIMS_API_URL is not configured for company ${companyId}. Set EIMS_API_URL or EIMS_SANDBOX=true to enable EIMS integration.`);
    }

    const authMode = (cfg?.get<string>('EIMS_AUTH_MODE') || 'key') as EimsAuthMode;
    const verifySignature = cfg?.get<string>('EIMS_VERIFY_RESPONSE_SIGNATURE', 'true') !== 'false';

    const integrationConfig: EimsIntegrationConfig = {
      apiUrl: apiUrl ?? cfg?.get<string>('EIMS_API_FALLBACK_URL') ?? '',
      sandbox,
      clientId: cfg?.get<string>('EIMS_CLIENT_ID') ?? '',
      clientSecret: cfg?.get<string>('EIMS_CLIENT_SECRET') ?? '',
      apiKey: cfg?.get<string>('EIMS_API_KEY') ?? '',
      tin: cfg?.get<string>('EIMS_TIN') ?? '',
      systemNumber: cfg?.get<string>('EIMS_SYSTEM_NUMBER') ?? '',
      systemType: (cfg?.get<string>('EIMS_DEFAULT_SYSTEM_TYPE') || 'ERP') as 'ERP' | 'POS' | 'MANUAL',
      timeout: cfg?.get<number>('EIMS_TIMEOUT_MS', EIMS_TIMEOUT_MS),
      authMode,
      endpoints: {
        auth: cfg?.get<string>('EIMS_API_AUTH_PATH') ?? '/v1/auth/login',
        register: cfg?.get<string>('EIMS_API_REGISTER_PATH') ?? '/v1/register',
        bulkRegister: cfg?.get<string>('EIMS_API_BULK_REGISTER_PATH') ?? '/v1/bulkRegister',
        cancel: cfg?.get<string>('EIMS_API_CANCEL_PATH') ?? '/v1/cancel',
        bulkCancel: cfg?.get<string>('EIMS_API_BULK_CANCEL_PATH') ?? '/v1/bulkCancel',
        verify: cfg?.get<string>('EIMS_API_VERIFY_PATH') ?? '/v1/verify',
        receiptSales: cfg?.get<string>('EIMS_API_RECEIPT_SALES_PATH') ?? '/v1/receipt/sales',
        receiptWithholding: cfg?.get<string>('EIMS_API_RECEIPT_WITHHOLDING_PATH') ?? '/v1/receipt/withholding',
        summaryReport: cfg?.get<string>('EIMS_API_SUMMARY_REPORT_PATH') ?? '/v1/summaryReport',
      },
      tls: this.resolveTlsMaterial(),
      oauth2: cfg?.get<string>('EIMS_OAUTH2_TOKEN_URL')
        ? {
            tokenUrl: cfg.get<string>('EIMS_OAUTH2_TOKEN_URL') as string,
            scope: cfg?.get<string>('EIMS_OAUTH2_SCOPE') || undefined,
          }
        : undefined,
      trustedPublicKeyPem: this.readPemEnv('EIMS_TRUSTED_PUBLIC_KEY_PATH'),
      verifyResponseSignature: verifySignature,
    };

    const getSigningMaterial = async () => {
      if (sandbox) return null;
      // Resolve THIS company's INSA certificate + private key, never a default.
      const privateKeyPem = await this.certificates.getDecryptedPrivateKey(companyId);
      const certificateB64 = await this.certificates.getCertificateB64(companyId);
      if (!privateKeyPem || !certificateB64) return null;
      return { privateKeyPem, certificateB64 };
    };

    // FR-AUTH-1: persist the authentication event (last successful
    // auth timestamp) on the company's approved source system.
    // The tokens themselves remain in memory only — never at rest.
    const onAuthenticated = () => {
      this.prisma.eimsSourceSystem
        .updateMany({
          where: { companyId, status: 'APPROVED' },
          data: { lastAuthAt: new Date() },
        })
        .catch((err) =>
          this.logger.warn(`Failed to persist EIMS lastAuthAt: ${String(err)}`),
        );
    };

    return new MorEimsClient(integrationConfig, getSigningMaterial, onAuthenticated);
  }

  /**
   * Reads a PEM file referenced by an environment variable. Returns undefined
   * when the variable is unset so the client can distinguish "not configured"
   * from "configured with a broken file"; a configured-but-unreadable path is
   * logged and treated as missing rather than crashing the whole service.
   */
  private readPemEnv(key: string): string | undefined {
    const filePath = this.config?.get<string>(key);
    if (!filePath) return undefined;
    try {
      return readFileSync(filePath, 'utf8');
    } catch (err) {
      this.logger.error(`Unable to read ${key} at "${filePath}": ${(err as Error).message}`);
      return undefined;
    }
  }

  /** Resolves the mTLS client material from EIMS_TLS_*_PATH, if configured. */
  private resolveTlsMaterial(): EimsTlsMaterial | undefined {
    const certPem = this.readPemEnv('EIMS_TLS_CERT_PATH');
    const keyPem = this.readPemEnv('EIMS_TLS_KEY_PATH');
    if (!certPem || !keyPem) return undefined;
    return { certPem, keyPem, caPem: this.readPemEnv('EIMS_TLS_CA_PATH') };
  }

  /**
   * Build the MoR mapping defaults for a company: seller identity from the
   * `Company` row + the per-company source system, with environment fallbacks
   * for any sparse address field.
   */
  private async buildMappingDefaults(
    companyId: string,
    opts?: { systemNumber?: string; salesPersonName?: string; cashierName?: string },
  ): Promise<{ defaults: MorMappingDefaults; source: { id: string; systemNumber: string } }> {
    const cfg = this.config;
    const company = await this.prisma.company.findFirst({ where: { id: companyId } });
    const source = opts?.systemNumber
      ? await this.prisma.eimsSourceSystem.findFirst({
          where: { companyId, systemNumber: opts.systemNumber },
        })
      : await this.prisma.eimsSourceSystem.findFirst({
          where: { companyId, status: 'APPROVED' },
          orderBy: { createdAt: 'desc' },
        });

    if (!source) {
      throw new BadRequestException(
        `No approved EIMS source system registered for company ${companyId}. ` +
          'Register and approve a source system before submitting invoices to the MoR.',
      );
    }

    const defaults: MorMappingDefaults = {
      country: cfg?.get<string>('EIMS_DEFAULT_COUNTRY') || 'ETHIOPIA',
      sellerCity: cfg?.get<string>('EIMS_DEFAULT_CITY') || 'Addis Ababa',
      sellerRegion: cfg?.get<string>('EIMS_DEFAULT_REGION') || 'Addis Ababa',
      sellerWereda: cfg?.get<string>('EIMS_DEFAULT_WEREDA') || '01',
      sellerSubCity: cfg?.get<string>('EIMS_DEFAULT_SUBCITY') || null,
      sellerLocality: cfg?.get<string>('EIMS_DEFAULT_LOCALITY') || null,
      sellerZone: cfg?.get<string>('EIMS_DEFAULT_ZONE') || null,
      sellerKebele: cfg?.get<string>('EIMS_DEFAULT_KEBELE') || null,
      sellerHouseNumber: cfg?.get<string>('EIMS_DEFAULT_HOUSE_NUMBER') || null,
      sellerPhone: cfg?.get<string>('EIMS_DEFAULT_PHONE') || '',
      sellerEmail: cfg?.get<string>('EIMS_DEFAULT_EMAIL') || '',
      paymentMode: cfg?.get<string>('EIMS_DEFAULT_PAYMENT_MODE') || 'CASH',
      paymentTerm: cfg?.get<string>('EIMS_DEFAULT_PAYMENT_TERM') || 'IMMEDIATE',
      systemType: (source.systemType as 'ERP' | 'POS' | 'MANUAL') ?? (cfg?.get<string>('EIMS_DEFAULT_SYSTEM_TYPE') || 'ERP') as 'ERP' | 'POS' | 'MANUAL',
      systemNumber: source.systemNumber,
      version: cfg?.get<string>('EIMS_DEFAULT_VERSION') || '1.0.0',
      currency: company?.currencyCode || cfg?.get<string>('DEFAULT_CURRENCY') || 'ETB',
      salesPersonName: opts?.salesPersonName,
      cashierName: opts?.cashierName,
    };

    // Prefer the company's own seller profile (e.g. a Government Institution's
    // TIN/legal-name/address stored on the tenant) over the deployment-level
    // env defaults, so each company files invoices to the MoR under its own
    // identity rather than a shared default.
    try {
      const settings = company?.settings ? JSON.parse(company.settings) : null;
      const seller = settings?.sellerDetails;
      if (seller && typeof seller === 'object') {
        if (seller.phone) defaults.sellerPhone = seller.phone;
        if (seller.email) defaults.sellerEmail = seller.email;
        if (seller.region) defaults.sellerRegion = seller.region;
        if (seller.city) defaults.sellerCity = seller.city;
        if (seller.wereda) defaults.sellerWereda = seller.wereda;
        if (seller.zone) defaults.sellerZone = seller.zone;
        if (seller.kebele) defaults.sellerKebele = seller.kebele;
        if (seller.houseNumber) defaults.sellerHouseNumber = seller.houseNumber;
        if (seller.subCity) defaults.sellerSubCity = seller.subCity;
        if (seller.locality) defaults.sellerLocality = seller.locality;
        if (seller.country) defaults.country = seller.country;
        if (seller.legalName) defaults.sellerLegalName = seller.legalName;
        if (seller.tin) defaults.sellerTin = seller.tin;
        if (seller.vatNumber) defaults.sellerVatNumber = seller.vatNumber;
      }
    } catch {
      // ignore malformed company settings JSON; env defaults remain in effect
    }

    return {
      defaults,
      source: { id: source.id, systemNumber: source.systemNumber },
    };
  }

  // ── Source systems (company-level MoR onboarding record) ─────────────────────

  async registerSourceSystem(companyId: string, dto: RegisterSourceSystemDto) {
    const upserted = await this.prisma.eimsSourceSystem.upsert({
      where: { companyId_systemNumber: { companyId, systemNumber: dto.systemNumber } },
      create: {
        companyId,
        systemNumber: dto.systemNumber,
        systemType: dto.systemType,
        enterpriseId: dto.enterpriseId,
        establishmentId: dto.establishmentId,
        clientId: dto.clientId,
        clientSecret: dto.clientSecret,
        apiKey: dto.apiKey,
        callbackUrl: dto.callbackUrl,
        status: 'PENDING',
      },
      update: {
        systemType: dto.systemType,
        enterpriseId: dto.enterpriseId,
        establishmentId: dto.establishmentId,
        clientId: dto.clientId,
        clientSecret: dto.clientSecret,
        apiKey: dto.apiKey,
        callbackUrl: dto.callbackUrl,
      },
    });
    return { success: true, data: upserted };
  }

  async listSourceSystems(companyId: string) {
    const rows = await this.prisma.eimsSourceSystem.findMany({
      where: { companyId },
    });
    return { success: true, data: rows };
  }

  // ── Invoice registration ─────────────────────────────────────────────────────

  private toMorRequest(companyId: string, dto: RegisterInvoiceDto): EimsInvoiceRegistrationRequest {
    const cfg = this.config;
    return {
      SellerDetails: {
        Tin: dto.seller.tin,
        LegalName: dto.seller.legalName,
        VatNumber: dto.seller.vatNumber,
        Phone: dto.seller.phone,
        Email: dto.seller.email,
        City: dto.seller.city,
        Region: dto.seller.region,
        Wereda: dto.seller.wereda,
        HouseNumber: dto.seller.houseNumber ?? null,
        SubCity: dto.seller.subCity ?? null,
        Locality: dto.seller.locality ?? null,
        IdNumber: dto.seller.idNumber,
        IdType: dto.seller.idType,
        Country: dto.seller.country || cfg.get<string>('EIMS_DEFAULT_COUNTRY') || 'ETHIOPIA',
        Zone: dto.seller.zone,
        Kebele: dto.seller.kebele,
      },
      BuyerDetails: {
        Tin: dto.buyer.tin,
        LegalName: dto.buyer.legalName,
        VatNumber: dto.buyer.vatNumber,
        Phone: dto.buyer.phone,
        Email: dto.buyer.email,
        City: dto.buyer.city,
        Region: dto.buyer.region,
        Wereda: dto.buyer.wereda,
        HouseNumber: dto.buyer.houseNumber ?? null,
        SubCity: dto.buyer.subCity ?? null,
        Locality: dto.buyer.locality ?? null,
        IdNumber: dto.buyer.idNumber,
        IdType: dto.buyer.idType,
        Country: dto.buyer.country || cfg.get<string>('EIMS_DEFAULT_COUNTRY') || 'ETHIOPIA',
        Zone: dto.buyer.zone,
        Kebele: dto.buyer.kebele,
      },
      DocumentDetails: {
        DocumentNumber: dto.documentNumber,
        Date: dto.date,
        Type: dto.documentType,
      },
      ItemList: dto.lines.map((l) => ({
        LineNumber: l.lineNumber,
        ItemCode: l.itemCode,
        ProductDescription: l.productDescription,
        NatureOfSupplies: l.natureOfSupplies,
        Unit: l.unit,
        Quantity: l.quantity,
        UnitPrice: Number(l.unitPrice),
        PreTaxValue: Number(l.preTaxValue),
        Discount: Number(l.discount),
        TaxCode: l.taxCode,
        TaxAmount: Number(l.taxAmount),
        ExciseTaxValue: Number(l.exciseTaxValue),
        HarmonizationCode: l.harmonizationCode ?? null,
        TotalLineAmount: Number(l.totalLineAmount),
      })),
      PaymentDetails: {
        Mode: dto.paymentMode || cfg.get<string>('EIMS_DEFAULT_PAYMENT_MODE') || 'CASH',
        PaymentTerm: dto.paymentTerm || cfg.get<string>('EIMS_DEFAULT_PAYMENT_TERM') || 'IMMEDIATE',
      },
      ReferenceDetails: {
        PreviousIrn: dto.previousIrn ?? '',
        RelatedDocument: dto.relatedDocument ?? null,
      },
      SourceSystem: {
        SystemNumber: dto.systemNumber,
        SystemType: dto.systemType,
        SalesPersonName: dto.salesPersonName ?? '',
        CashierName: dto.cashierName ?? '',
        InvoiceCounter: 0,
      },
      TransactionType: dto.transactionType,
      ValueDetails: {
        TotalValue: Number(dto.totalValue),
        TaxValue: Number(dto.taxValue),
        ExciseValue: Number(dto.exciseValue),
        IncomeWithholdValue: Number(dto.incomeWithholdValue),
        TransactionWithholdValue: Number(dto.transactionWithholdValue),
        Discount: Number(dto.discount),
        InvoiceCurrency: dto.invoiceCurrency,
      },
      Version: dto.version || cfg.get<string>('EIMS_DEFAULT_VERSION') || '1.0.0',
    };
  }

  async registerInvoice(companyId: string, dto: RegisterInvoiceDto) {
    const morRequest = this.toMorRequest(companyId, dto);
    let res: EimsRegistrationResponse;
    try {
      res = await this.getClient(companyId).registerInvoice(morRequest);
    } catch (err) {
      await this.persistFailure(companyId, dto.invoiceId, morRequest, err);
      throw err;
    }

    const verified = await this.verifyMorReceipt(res.body);
    this.enforceSignaturePolicy(verified);

    const saved = await this.prisma.$transaction(async (tx) => {
      const source = await tx.eimsSourceSystem.findFirst({
        where: { companyId, systemNumber: dto.systemNumber },
      });
      const existing = await tx.eimsRegistration.findFirst({
        where: { companyId, invoiceId: dto.invoiceId },
      });
      if (existing) {
        return tx.eimsRegistration.update({
          where: { id: existing.id },
          data: {
            sourceSystemId: source?.id ?? null,
            irn: res.body.irn,
            documentNumber: res.body.documentNumber,
            status: this.mapStatus(res.body.status),
            signedQr: res.body.signedQR,
            signedInvoice: res.body.signedInvoice,
            invoiceSignature: res.body.invoiceSignature,
            signatureVerified: verified,
            signatureVerifiedAt: verified === null ? null : new Date(),
            ackDate: new Date(res.body.ackDate),
            requestPayload: JSON.stringify(morRequest),
            responsePayload: JSON.stringify(res.body),
            submissionMode: this.getClient(companyId).sandbox ? 'sandbox' : 'live',
            registeredAt: new Date(),
          },
        });
      }
      return tx.eimsRegistration.create({
        data: {
          companyId,
          invoiceId: dto.invoiceId,
          sourceSystemId: source?.id ?? null,
          irn: res.body.irn,
          documentNumber: res.body.documentNumber,
          status: this.mapStatus(res.body.status),
          signedQr: res.body.signedQR,
          signedInvoice: res.body.signedInvoice,
          invoiceSignature: res.body.invoiceSignature,
          signatureVerified: verified,
          signatureVerifiedAt: verified === null ? null : new Date(),
          ackDate: new Date(res.body.ackDate),
          requestPayload: JSON.stringify(morRequest),
          responsePayload: JSON.stringify(res.body),
          submissionMode: this.getClient(companyId).sandbox ? 'sandbox' : 'live',
          registeredAt: new Date(),
        },
      });
    });

    return { success: true, data: saved, mor: res.body };
  }

  /**
   * Validate that an OVDS invoice has all MoR-required fields populated.
   *
   * MoR rejects submissions missing seller TIN, buyer identity, item lines,
   * or currency. We fail fast with a clear BadRequestException rather than
   * wasting a round-trip on a request the MoR would reject with SCHEMA ERROR.
   *
   * IRN is generated by the MoR on registration — we do NOT generate it
   * client-side. We only validate that, if the invoice was already registered,
   * the existing IRN is still present.
   */
  private validateInvoiceForMor(companyId: string, invoice: {
    invoiceNumber: string;
    customerId?: string | null;
    customer?: { name?: string | null; tin?: string | null; phone?: string | null; email?: string | null } | null;
    customerName?: string | null;
    customerPhone?: string | null;
    customerEmail?: string | null;
    invoiceItem?: unknown[];
    currencyCode?: string | null;
    status?: string | null;
    company?: { tin?: string | null; name?: string | null } | null;
  }): void {
    const errors: string[] = [];

    if (!invoice.company?.tin) {
      errors.push('Seller/company TIN is required for MoR submission');
    } else if (!/^\d{10}$/.test(invoice.company.tin.replace(/\D/g, ''))) {
      errors.push(`Seller TIN "${invoice.company.tin}" is not a valid 10-digit Ethiopian TIN`);
    }

    if (!invoice.company?.name) {
      errors.push('Seller/company legal name is required for MoR submission');
    }

    const buyerName = invoice.customer?.name ?? invoice.customerName;
    if (!buyerName) {
      errors.push('Buyer/customer name is required for MoR submission');
    }

    if (!invoice.invoiceItem || invoice.invoiceItem.length === 0) {
      errors.push('At least one invoice line item is required for MoR submission');
    }

    if (!invoice.currencyCode) {
      errors.push('Invoice currency is required for MoR submission');
    }

    if (invoice.status === 'DRAFT') {
      errors.push('Draft invoices cannot be submitted to the MoR. Finalize the invoice first.');
    }

    // FR-REG-7: a walk-in customer (no customer record linked to
    // the invoice) must be reachable — MoR requires a verifiable
    // buyer contact on unregistered (B2C) buyers.
    if (!invoice.customerId) {
      const phone = invoice.customer?.phone ?? invoice.customerPhone;
      const email = invoice.customer?.email ?? invoice.customerEmail;
      if (!phone && !email) {
        errors.push(
          'Walk-in customers must have a phone number or email address on file before registration with the MoR.',
        );
      }
    }

    if (errors.length > 0) {
      throw new BadRequestException({
        message: `Invoice ${invoice.invoiceNumber} is not ready for MoR submission`,
        errors,
      });
    }
  }

  /**
   * Create an `InvoiceActivity` record for an EIMS registration attempt.
   *
   * This gives the audit trail / activity-log view the same visibility into
   * MoR filings that it has for payments, edits, etc. — every submit, cancel,
   * verify, and filing is recorded as a discrete action. FR-AUD-1: the entry
   * captures the acting user, the affected document, a description, the
   * client IP address and a timestamp (createdAt default).
   */
  private async recordEimsActivity(
    tx: Prisma.TransactionClient,
    companyId: string,
    invoiceId: string,
    action: string,
    detail: string,
    performedBy?: string | null,
    ipAddress?: string | null,
  ): Promise<void> {
    await (tx as any).eimsAuditLog.create({
      data: {
        companyId,
        action,
        model: 'Invoice',
        resId: invoiceId,
        resName: null,
        userId: performedBy ?? 'system',
        description: detail.slice(0, 500),
        ipAddress: ipAddress ?? null,
        createdAt: new Date(),
      },
    });
  }

  /**
   * Submit an OVDS `Invoice` to MoR EIMS end-to-end:
   *
   *   Data flow (OVDS invoice creation → EIMS registration → MoR confirmation → OVDS status update):
   *     1. Load the OVDS `Invoice` aggregate (header + lines + company + customer).
   *     2. Validate the invoice for MoR submission (required fields, status checks).
   *        IRN is generated BY THE MoR on registration — we do not create it.
   *     3. Map the OVDS invoice → MoR EIMS payload via the data-mapping registry
   *        (`mapInvoiceToMorRequest`), which resolves seller/buyer party details,
   *        item lines, tax breakdown, and QR/signature fields.
   *     4. Sign (INSA certificate) and POST to the MoR core API via the per-company
   *        `MorEimsClient`. Retries on 502/503/504; sandbox mode short-circuits to a
   *        deterministic mock acknowledgement.
   *     5. Verify the MoR receipt signature (RSA-SHA512 against EIMS_MOR_CERTIFICATE)
   *        when a trusted cert is configured.
   *     6. Persist the MoR acknowledgement (`EimsRegistration`) and reflect the IRN +
   *        status back onto the OVDS `Invoice` row (single source of truth for
   *        `eimsIrn` / `eimsStatus` / `eimsSignedQr`).
   *     7. Create an `InvoiceActivity` row so the filing is visible in the invoice's
   *        audit trail.
   *
   * This is the canonical "input → process → output → submit → MoR confirm" path;
   * the frontend only needs to pass the OVDS invoice id.
   */
  async registerSalesInvoice(
    companyId: string,
    invoiceId: string,
    opts?: RegisterInvoiceInputDto,
    performedBy?: string | null,
    ipAddress?: string | null,
  ) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, companyId },
      include: { invoiceItem: true, company: true, customer: true },
    });
    if (!invoice) {
      throw new NotFoundException(`Invoice ${invoiceId} not found for company ${companyId}`);
    }

    // FR-REG-4 / NFR-6: an invoice that already carries an IRN is
    // already fiscalized — re-registering would create a duplicate
    // MoR registration, so this is a no-op returning the existing
    // registration.
    const existingRegistration = await this.prisma.eimsRegistration.findFirst({
      where: { companyId, invoiceId },
    });
    if (existingRegistration?.irn && existingRegistration.status === 'REGISTERED') {
      this.logger.log(
        `Invoice ${invoiceId} already registered with MoR (IRN ${existingRegistration.irn}); skipping duplicate registration.`,
      );
      return { success: true, data: existingRegistration, mor: null, alreadyRegistered: true };
    }

    this.validateInvoiceForMor(companyId, invoice);

    const { defaults, source } = await this.buildMappingDefaults(companyId, {
      systemNumber: opts?.systemNumber ?? (invoice as { fsNo?: string | null }).fsNo ?? undefined,
      salesPersonName: opts?.salesPersonName,
      cashierName: opts?.cashierName,
    });

    const morRequest = mapInvoiceToMorRequest(
      invoice as unknown as OVDSInvoiceLike,
      defaults,
    );

    let res: EimsRegistrationResponse;
    try {
      res = await this.getClient(companyId).registerInvoice(morRequest);
    } catch (err) {
      await this.persistFailure(companyId, invoiceId, morRequest, err);
      throw err;
    }

    const verified = await this.verifyMorReceipt(res.body);
    this.enforceSignaturePolicy(verified);

    const sandbox = this.getClient(companyId).sandbox;
    const status = this.mapStatus(res.body.status);
    const saved = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.eimsRegistration.findFirst({
        where: { companyId, invoiceId },
      });
      const regData = {
        companyId,
        invoiceId,
        sourceSystemId: source?.id ?? null,
        irn: res.body.irn,
        documentNumber: res.body.documentNumber,
        status,
        signedQr: res.body.signedQR,
        signedInvoice: res.body.signedInvoice,
        invoiceSignature: res.body.invoiceSignature,
        signatureVerified: verified,
        signatureVerifiedAt: verified === null ? null : new Date(),
        ackDate: new Date(res.body.ackDate),
        requestPayload: JSON.stringify(morRequest),
        responsePayload: JSON.stringify(res.body),
        submissionMode: sandbox ? 'sandbox' : 'live',
        registeredAt: new Date(),
      };
      const reg = existing
        ? await tx.eimsRegistration.update({ where: { id: existing.id }, data: regData })
        : await tx.eimsRegistration.create({ data: regData });

      await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          eimsIrn: res.body.irn,
          eimsStatus: status,
          eimsSignedQr: res.body.signedQR,
          eimsRegisteredAt: new Date(),
          eimsDocumentNumber: res.body.documentNumber,
          eimsPaymentMode: morRequest.PaymentDetails?.Mode ?? null,
        },
      });

      // Audit trail: record the registration filing.
      await this.recordEimsActivity(
        tx,
        companyId,
        invoiceId,
        'EIMS_REGISTER',
        `Invoice filed to MoR EIMS (status=${status}, irn=${res.body.irn ?? 'n/a'}, mode=${sandbox ? 'sandbox' : 'live'})`,
        performedBy,
        ipAddress,
      );

      return reg;
    });

    // FR-NOT-1/2: notify the customer of the fiscal event.
    // Fire-and-forget — never blocks or rolls back the filing (NFR-7).
    this.dispatchNotification(companyId, {
      eventType: 'INVOICE_REGISTERED',
      documentId: saved.id,
      documentType: 'REGISTRATION',
      customerPhone: invoice.customer?.phone ?? invoice.customerPhone,
      customerEmail: invoice.customer?.email ?? invoice.customerEmail,
      customerName: invoice.customer?.name ?? invoice.customerName,
      documentNumber: invoice.invoiceNumber,
      irn: res.body.irn,
      qrCodeBase64: res.body.signedQR,
      performedBy,
    });

    return { success: true, data: saved, mor: res.body };
  }

  /**
   * Fire-and-forget customer notification dispatch (FR-NOT-1..4).
   * A notification-channel failure is logged but never propagates
   * into the fiscal transaction (NFR-7).
   */
  private dispatchNotification(
    companyId: string,
    ctx: {
      eventType: 'INVOICE_REGISTERED' | 'INVOICE_CANCELLED' | 'SALES_RECEIPT_ISSUED' | 'WITHHOLDING_RECEIPT_ISSUED';
      documentId: string;
      documentType: 'REGISTRATION' | 'RECEIPT_SALES' | 'RECEIPT_WITHHOLDING';
      customerPhone?: string | null;
      customerEmail?: string | null;
      customerName?: string | null;
      documentNumber?: string;
      irn?: string | null;
      rrn?: string | null;
      qrCodeBase64?: string | null;
      performedBy?: string | null;
    },
  ): void {
    this.notifications
      .notifyFiscalEvent({
        companyId,
        eventType: ctx.eventType,
        documentId: ctx.documentId,
        documentType: ctx.documentType,
        customerPhone: ctx.customerPhone ?? undefined,
        customerEmail: ctx.customerEmail ?? undefined,
        customerName: ctx.customerName ?? undefined,
        documentNumber: ctx.documentNumber,
        irn: ctx.irn ?? undefined,
        rrn: ctx.rrn ?? undefined,
        qrCodeBase64: ctx.qrCodeBase64 ?? undefined,
        performedBy: ctx.performedBy ?? undefined,
      })
      .catch((err) =>
        this.logger.error(`EIMS notification dispatch failed: ${String(err)}`),
      );
  }

  private async persistFailure(
    companyId: string,
    invoiceId: string,
    request: unknown,
    err: unknown,
  ) {
    const message = err instanceof MorEimsError ? err.message : String(err);
    const systemNumber = (request as { SourceSystem?: { SystemNumber?: string } })?.SourceSystem?.SystemNumber;
    await this.prisma.$transaction(async (tx) => {
      const source = systemNumber
        ? await tx.eimsSourceSystem.findFirst({ where: { companyId, systemNumber } })
        : null;
      const existing = await tx.eimsRegistration.findFirst({
        where: { companyId, invoiceId },
      });
      if (existing) {
        await tx.eimsRegistration.update({
          where: { id: existing.id },
          data: {
            sourceSystemId: source?.id ?? null,
            status: 'FAILED',
            errorMessage: message.slice(0, 1000),
            requestPayload: JSON.stringify(request),
            attemptCount: { increment: 1 },
          },
        });
      } else {
        await tx.eimsRegistration.create({
          data: {
            companyId,
            invoiceId,
            sourceSystemId: source?.id ?? null,
            status: 'FAILED',
            errorMessage: message.slice(0, 1000),
            requestPayload: JSON.stringify(request),
            attemptCount: 1,
          },
        });
      }
    });
  }

  /**
   * Verify the MoR's cryptographic receipt on a registration response.
   *
   * The MoR returns a base64 `signedInvoice` plus an RSA-SHA512 `invoiceSignature`
   * over it. We verify that against the trusted MoR public certificate
   * (EIMS_MOR_CERTIFICATE). The certificate is *not* taken from the response —
   * a network MITM could swap it — so, without the trusted cert, verification is
   * simply skipped and the acknowledgement is recorded as unverified rather than
   * silently trusted.
   *
   * @returns null when not attempted (sandbox / no cert / no signature), else the
   *          verification outcome. Never throws for a *bad* signature; the caller
   *          decides how strict to be.
   */
  private async verifyMorReceipt(body: {
    signedInvoice?: string | null;
    invoiceSignature?: string | null;
  }): Promise<boolean | null> {
    const cert = this.config?.get<string>('EIMS_MOR_CERTIFICATE');
    if (!cert || cert.trim() === '') {
      this.logger.warn(
        'EIMS_MOR_CERTIFICATE is not configured; MoR response signatures will not be cryptographically verified.',
      );
      return null;
    }
    if (!body.signedInvoice || !body.invoiceSignature) {
      this.logger.warn('MoR response is missing signedInvoice/invoiceSignature; cannot verify receipt.');
      return null;
    }
    try {
      return await verifyMoRInvoiceSignature(body.signedInvoice, body.invoiceSignature, cert);
    } catch (err) {
      this.logger.error(`MoR receipt verification threw: ${String(err)}`);
      return false;
    }
  }

  /**
   * Enforce the configured policy for an unverifiable receipt. When strict mode
   * is on, a receipt that failed (or was not attempted because of a missing
   * certificate) is rejected so an unverified acknowledgement never reaches the
   * compliance ledger as if it were confirmed.
   */
  private enforceSignaturePolicy(verified: boolean | null): void {
    const strict = this.config?.get<string>('EIMS_REQUIRE_SIGNATURE_VERIFICATION') === 'true';
    if (strict && verified !== true) {
      throw new UnprocessableEntityException(
        verified === false
          ? 'MoR response signature did not verify against the trusted MoR certificate.'
          : 'MoR response signature could not be verified (certificate or signature missing).',
      );
    }
  }

  private mapStatus(s: string | undefined): string {
    switch ((s ?? '').toUpperCase()) {
      case 'REGISTERED':
      case 'ACTIVE':
        return 'REGISTERED';
      case 'CANCELLED':
        return 'CANCELLED';
      case 'PENDING':
        return 'PENDING';
      default:
        return 'FAILED';
    }
  }

  /**
   * Cancel a MoR-registered invoice.
   *
   * Data flow:
   *   1. Resolve the existing MoR IRN from the `EimsRegistration` row.
   *   2. POST to the MoR /v1/cancel endpoint with reason code + remark.
   *   3. Persist cancellation on the `EimsRegistration` row and reflect
   *      `eimsStatus = CANCELLED` back onto the OVDS `Invoice`.
   *   4. Record an `EIMS_CANCEL` activity for the audit trail.
   *   5. Notify the customer of the cancellation (non-blocking).
   */
  async cancelInvoice(
    companyId: string,
    invoiceId: string,
    dto: CancelInvoiceDto,
    performedBy?: string | null,
    ipAddress?: string | null,
  ) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, companyId },
      select: { invoiceNumber: true, customer: true, customerPhone: true, customerEmail: true, customerName: true },
    });

    const morResponse = await this.prisma.$transaction(async (tx) => {
      const reg = await tx.eimsRegistration.findFirst({
        where: { companyId, invoiceId },
      });
      if (!reg || !reg.irn) {
        throw new NotFoundException(`No registered IRN found for invoice ${invoiceId}`);
      }
      const request: EimsCancellationRequest = {
        irn: reg.irn,
        reasonCode: dto.reasonCode,
        remark: dto.remark,
      };
      const res = await this.getClient(companyId).cancelInvoice(request);
      await tx.eimsRegistration.update({
        where: { id: reg.id },
        data: {
          status: 'CANCELLED',
          reason: dto.remark ?? dto.reasonCode,
          cancelledAt: new Date(res.body.cancellationDate),
          responsePayload: JSON.stringify(res.body),
        },
      });
      await tx.invoice.updateMany({
        where: { id: invoiceId, companyId },
        data: { eimsStatus: 'CANCELLED' },
      });
      await this.recordEimsActivity(
        tx,
        companyId,
        invoiceId,
        'EIMS_CANCEL',
        `Invoice cancelled with MoR EIMS (reason=${dto.reasonCode}, irn=${reg.irn})`,
        performedBy,
        ipAddress,
      );
      return { res: res.body, irn: reg.irn };
    });

    // FR-NOT-1/2: notify the customer of the cancellation.
    this.dispatchNotification(companyId, {
      eventType: 'INVOICE_CANCELLED',
      documentId: invoiceId,
      documentType: 'REGISTRATION',
      customerPhone: invoice?.customer?.phone ?? invoice?.customerPhone,
      customerEmail: invoice?.customer?.email ?? invoice?.customerEmail,
      customerName: invoice?.customer?.name ?? invoice?.customerName,
      documentNumber: invoice?.invoiceNumber,
      irn: morResponse.irn,
      performedBy,
    });

    return { success: true, data: { irn: '', ...morResponse.res } };
  }

  async verifyInvoice(companyId: string, dto: VerifyInvoiceDto) {
    const res = await this.getClient(companyId).verify(dto.irn);
    return { success: true, data: res.body };
  }

  /**
   * Verify an OVDS invoice's MoR IRN. Resolves the IRN from the registration
   * row (so the frontend only needs the OVDS invoice id) and reflects the
   * verified status back onto the OVDS `Invoice` row.
   */
  async verifyInvoiceById(companyId: string, invoiceId: string) {
    const reg = await this.prisma.eimsRegistration.findFirst({
      where: { companyId, invoiceId },
    });
    if (!reg || !reg.irn) {
      throw new NotFoundException(`No registered IRN found for invoice ${invoiceId}`);
    }
    const res = await this.getClient(companyId).verify(reg.irn);
    await this.prisma.invoice.updateMany({
      where: { id: invoiceId, companyId },
      data: { eimsStatus: this.mapStatus(res.body.status) },
    });
    return { success: true, data: res.body };
  }

  // ── Bulk ─────────────────────────────────────────────────────────────────────

  async bulkRegister(companyId: string, dto: BulkRegisterDto) {
    // Resolve the per-invoice MoR requests server-side from the OVDS invoices
    // so the frontend only submits a list of invoice ids (the canonical flow).
    const invoices = await this.prisma.invoice.findMany({
      where: { id: { in: dto.invoiceIds }, companyId },
      include: { invoiceItem: true, company: true, customer: true },
    });
    const { defaults } = await this.buildMappingDefaults(companyId);
    const morRequests = invoices.map((inv) =>
      mapInvoiceToMorRequest(inv as unknown as OVDSInvoiceLike, defaults),
    );

    const { response, status } = await this.getClient(companyId).bulkRegister(morRequests);
    const job = await this.prisma.$transaction(async (tx) => {
      return tx.eimsBulkJob.create({
        data: {
          companyId,
          jobType: 'BULK_REGISTER',
          conversationId: response.conversationId,
          status: 'PENDING',
          requestCount: invoices.length,
          submissionMode: this.getClient(companyId).sandbox ? 'sandbox' : 'live',
          invoiceIds: JSON.stringify(dto.invoiceIds),
        },
      });
    });
    return {
      success: true,
      data: { conversationId: response.conversationId, status, jobId: job.id },
    };
  }

  async bulkCancel(companyId: string, dto: BulkCancelDto) {
    // Resolve the MoR IRN for each OVDS invoiceId from the eimsRegistration table
    // so the MoR does not receive an invoiceId where it expects an IRN.
    const invoiceIds = dto.items.map((i) => i.invoiceId);
    const registrations = await this.prisma.eimsRegistration.findMany({
      where: { companyId, invoiceId: { in: invoiceIds } },
      select: { invoiceId: true, irn: true },
    });
    const irnByInvoice = new Map(registrations.map((r) => [r.invoiceId, r.irn]));

    const items: EimsBulkCancellationItem[] = dto.items.map((i) => ({
      Irn: (irnByInvoice.get(i.invoiceId) ?? i.invoiceId) as string,
      ReasonCode: i.reasonCode,
      Remark: i.remark,
    }));

    const { response, status } = await this.getClient(companyId).bulkCancel(items);
    const job = await this.prisma.$transaction(async (tx) => {
      const created = await tx.eimsBulkJob.create({
        data: {
          companyId,
          jobType: 'BULK_CANCEL',
          conversationId: response.conversationId,
          status: 'PENDING',
          requestCount: dto.items.length,
          submissionMode: this.getClient(companyId).sandbox ? 'sandbox' : 'live',
        },
      });
      // Mark each registration as CANCELLED in sync with MoR
      for (const item of dto.items) {
        const irn = irnByInvoice.get(item.invoiceId);
        if (irn) {
          await tx.eimsRegistration.updateMany({
            where: { companyId, invoiceId: item.invoiceId, irn },
            data: { status: 'CANCELLED', reason: item.remark ?? item.reasonCode, cancelledAt: new Date() },
          });
          await tx.invoice.updateMany({
            where: { id: item.invoiceId, companyId },
            data: { eimsStatus: 'CANCELLED' },
          });
        }
      }
      return created;
    });
    return {
      success: true,
      data: { conversationId: response.conversationId, status, jobId: job.id },
    };
  }

  async listBulkJobs(companyId?: string) {
    const jobs = await this.prisma.eimsBulkJob.findMany({
      where: companyId ? { companyId } : undefined,
      orderBy: { createdAt: 'desc' },
      take: EIMS_BULK_JOBS_LIMIT,
    });
    return { success: true, data: jobs };
  }

  // ── Receipts ─────────────────────────────────────────────────────────────────

  async registerSalesReceipt(companyId: string, dto: SalesReceiptDto) {
    const cfg = this.config;
    const request: EimsSalesReceiptRequest = {
      ReceiptNumber: dto.receiptNumber,
      ReceiptType: 'Sales Receipts',
      Reason: dto.reason ?? 'Payment received',
      // NFR-8: timestamps submitted to the MoR are rendered in
      // the Africa/Addis_Ababa timezone regardless of server TZ.
      ReceiptDate: toMorTimestamp(new Date()),
      ReceiptCounter: '0', // resolved inside the transaction (FR-RCT-3)
      SourceSystemType: cfg.get<string>('EIMS_DEFAULT_SYSTEM_TYPE') || 'ERP',
      SourceSystemNumber: '', // resolved inside transaction
      ReceiptCurrency: cfg.get<string>('DEFAULT_CURRENCY') || 'ETB',
      CollectedAmount: Number(dto.collectedAmount),
      SellerTIN: this.getClient(companyId).tin,
      Invoices: [
        {
          InvoiceIRN: '', // resolved inside transaction
          PaymentCoverage: dto.paymentCoverage,
          InvoicePaidAmount: Number(dto.collectedAmount),
          TotalAmount: Number(dto.collectedAmount),
        },
      ],
      TransactionDetails: {
        ModeOfPayment: normalizePaymentMode(dto.paymentMode, cfg.get<string>('EIMS_DEFAULT_PAYMENT_MODE') || 'CASH'),
        ChequeNumber: dto.chequeNumber ?? null,
        CPONumber: dto.cpoNumber ?? null,
        CollectorName: dto.collectorName ?? undefined,
      },
    };

    const { saved, invoice } = await this.prisma.$transaction(async (tx) => {
      const reg = await tx.eimsRegistration.findFirst({
        where: { companyId, invoiceId: dto.invoiceId },
      });
      const source = reg?.sourceSystemId
        ? await tx.eimsSourceSystem.findFirst({ where: { id: reg.sourceSystemId } })
        : null;
      request.SourceSystemNumber = source?.systemNumber ?? '';
      request.Invoices[0].InvoiceIRN = reg?.irn ?? '';

      // FR-RCT-3: consume and increment the branch's fiscal
      // receipt counter; the incremented value is what MoR sees.
      const nextCounter = (source?.receiptCounter ?? 0) + 1;
      request.ReceiptCounter = String(nextCounter);
      if (source) {
        await tx.eimsSourceSystem.update({
          where: { id: source.id },
          data: { receiptCounter: nextCounter },
        });
      }

      const res = await this.getClient(companyId).registerSalesReceipt(request);
      const receipt = await tx.eimsReceipt.create({
        data: {
          companyId,
          invoiceId: dto.invoiceId,
          receiptNumber: dto.receiptNumber,
          receiptType: 'SALES',
          receiptIrn: res.body?.receiptIrn,
          collectedAmount: Number(dto.collectedAmount),
          status: this.mapStatus(res.body?.status),
          requestPayload: JSON.stringify(request),
          responsePayload: JSON.stringify(res.body),
          submissionMode: this.getClient(companyId).sandbox ? 'sandbox' : 'live',
          registeredAt: new Date(),
        },
      });
      await tx.invoice.updateMany({
        where: { id: dto.invoiceId, companyId },
        data: {
          eimsSalesReceiptRrn: res.body?.rrn ?? null,
          eimsSalesReceiptQr: res.body?.qr ?? res.body?.signedQR ?? null,
        },
      });
      await this.recordEimsActivity(
        tx,
        companyId,
        dto.invoiceId,
        'EIMS_RECEIPT_SALES',
        `Sales receipt ${dto.receiptNumber} registered with MoR (RRN=${res.body?.rrn ?? 'n/a'})`,
      );
      const invoice = await tx.invoice.findFirst({
        where: { id: dto.invoiceId, companyId },
        select: {
          invoiceNumber: true,
          customer: true,
          customerPhone: true,
          customerEmail: true,
          customerName: true,
        },
      });
      return { saved: receipt, invoice };
    });

    // FR-NOT-1/2: notify the customer of the issued receipt.
    this.dispatchNotification(companyId, {
      eventType: 'SALES_RECEIPT_ISSUED',
      documentId: saved.id,
      documentType: 'RECEIPT_SALES',
      customerPhone: invoice?.customer?.phone ?? invoice?.customerPhone,
      customerEmail: invoice?.customer?.email ?? invoice?.customerEmail,
      customerName: invoice?.customer?.name ?? invoice?.customerName,
      documentNumber: dto.receiptNumber,
      rrn: saved.receiptIrn,
      qrCodeBase64: null,
      performedBy: null,
    });

    // Re-fetch MoR response for the return payload
    const responsePayload = saved.responsePayload ? JSON.parse(saved.responsePayload) : {};
    return { success: true, data: saved, mor: responsePayload };
  }

  async registerWithholdingReceipt(companyId: string, dto: WithholdingReceiptDto) {
    const cfg = this.config;
    const request: EimsWithholdingReceiptRequest = {
      ReceiptNumber: dto.receiptNumber,
      Reason: dto.reason ?? 'Withholding remitted',
      ReceiptCounter: '0', // resolved inside the transaction (FR-RCT-3)
      SourceSystemType: cfg.get<string>('EIMS_DEFAULT_SYSTEM_TYPE') || 'ERP',
      SourceSystemNumber: '', // resolved inside transaction
      InvoiceDetail: { InvoiceIRN: '', Currency: cfg.get<string>('DEFAULT_CURRENCY') || 'ETB' },
      WithholdDetail: {
        Type: dto.withholdType,
        PreTaxAmount: Number(dto.preTaxAmount),
        WithholdingAmount: Number(dto.withholdingAmount),
      },
    };

    const { saved, invoice } = await this.prisma.$transaction(async (tx) => {
      const reg = await tx.eimsRegistration.findFirst({
        where: { companyId, invoiceId: dto.invoiceId },
      });
      const source = reg?.sourceSystemId
        ? await tx.eimsSourceSystem.findFirst({ where: { id: reg.sourceSystemId } })
        : null;
      request.SourceSystemNumber = source?.systemNumber ?? '';
      request.InvoiceDetail.InvoiceIRN = reg?.irn ?? '';

      // FR-RCT-3: consume and increment the branch's fiscal
      // receipt counter; the incremented value is what MoR sees.
      const nextCounter = (source?.receiptCounter ?? 0) + 1;
      request.ReceiptCounter = String(nextCounter);
      if (source) {
        await tx.eimsSourceSystem.update({
          where: { id: source.id },
          data: { receiptCounter: nextCounter },
        });
      }

      const res = await this.getClient(companyId).registerWithholdingReceipt(request);
      const receipt = await tx.eimsReceipt.create({
        data: {
          companyId,
          invoiceId: dto.invoiceId,
          receiptNumber: dto.receiptNumber,
          receiptType: 'WITHHOLDING',
          receiptIrn: res.body?.receiptIrn,
          collectedAmount: Number(dto.withholdingAmount),
          status: this.mapStatus(res.body?.status),
          requestPayload: JSON.stringify(request),
          responsePayload: JSON.stringify(res.body),
          submissionMode: this.getClient(companyId).sandbox ? 'sandbox' : 'live',
          registeredAt: new Date(),
        },
      });
      await tx.invoice.updateMany({
        where: { id: dto.invoiceId, companyId },
        data: {
          eimsWithholdingReceiptRrn: res.body?.rrn ?? null,
          eimsWhReceiptQr: res.body?.qr ?? res.body?.signedQR ?? null,
        },
      });
      await this.recordEimsActivity(
        tx,
        companyId,
        dto.invoiceId,
        'EIMS_RECEIPT_WITHHOLDING',
        `Withholding receipt ${dto.receiptNumber} registered with MoR (RRN=${res.body?.rrn ?? 'n/a'})`,
      );
      const invoice = await tx.invoice.findFirst({
        where: { id: dto.invoiceId, companyId },
        select: {
          invoiceNumber: true,
          customer: true,
          customerPhone: true,
          customerEmail: true,
          customerName: true,
        },
      });
      return { saved: receipt, invoice };
    });

    // FR-NOT-1/2: notify the customer of the issued withholding receipt.
    this.dispatchNotification(companyId, {
      eventType: 'WITHHOLDING_RECEIPT_ISSUED',
      documentId: saved.id,
      documentType: 'RECEIPT_WITHHOLDING',
      customerPhone: invoice?.customer?.phone ?? invoice?.customerPhone,
      customerEmail: invoice?.customer?.email ?? invoice?.customerEmail,
      customerName: invoice?.customer?.name ?? invoice?.customerName,
      documentNumber: dto.receiptNumber,
      rrn: saved.receiptIrn,
      qrCodeBase64: null,
      performedBy: null,
    });

    const responsePayload = saved.responsePayload ? JSON.parse(saved.responsePayload) : {};
    return { success: true, data: saved, mor: responsePayload };
  }

  /**
   * Process the MoR's asynchronous bulk-registration callback
   * (FR-BULK-2/3/4).
   *
   * For every per-document result the MoR reports:
   *   - success → upsert the `EimsRegistration` with the IRN /
   *     signed QR / status, reflect the IRN on the OVDS `Invoice`
   *     and auto-post the invoice if it was still in draft;
   *   - validation error → persist a FAILED registration carrying
   *     the MoR error message.
   * The batch itself is closed with success/failure counts and an
   * overall state of COMPLETED, PARTIAL or FAILED.
   */
  async handleBulkCallback(conversationId: string, status: string, results?: unknown[]) {
    const resultsList = Array.isArray(results) ? (results as BulkCallbackItem[]) : [];
    let successCount = 0;
    let failureCount = 0;

    await this.prisma.$transaction(async (tx) => {
      const job = await tx.eimsBulkJob.findFirst({
        where: { conversationId },
      });
      if (!job) {
        throw new NotFoundException(`Bulk job ${conversationId} not found`);
      }

      const companyId = job.companyId ?? '';
      const invoiceIds: string[] = job.invoiceIds
        ? JSON.parse(job.invoiceIds)
        : [];

      for (let i = 0; i < resultsList.length; i++) {
        const item = resultsList[i];
        const itemStatus = String(item.status ?? '').toUpperCase();
        const succeeded =
          itemStatus === 'REGISTERED' ||
          itemStatus === 'ACTIVE' ||
          (!!item.irn && !item.errorMessage && !String(item.message ?? '').includes('ERROR'));

        // Correlate the result back to the OVDS invoice:
        // explicit invoiceId → documentNumber match → positional.
        let invoiceId = item.invoiceId;
        if (!invoiceId && item.documentNumber) {
          const inv = await tx.invoice.findFirst({
            where: { companyId, invoiceNumber: item.documentNumber },
            select: { id: true },
          });
          invoiceId = inv?.id;
        }
        if (!invoiceId && invoiceIds[i]) {
          invoiceId = invoiceIds[i];
        }
        if (!invoiceId) continue;

        if (succeeded) {
          successCount++;
          const regData = {
            companyId,
            invoiceId,
            irn: item.irn ?? null,
            documentNumber: item.documentNumber ?? null,
            status: 'REGISTERED',
            signedQr: item.signedQR ?? null,
            signedInvoice: item.signedInvoice ?? null,
            invoiceSignature: item.invoiceSignature ?? null,
            ackDate: item.ackDate ? new Date(item.ackDate) : null,
            responsePayload: JSON.stringify(item),
            registeredAt: new Date(),
          };
          const existing = await tx.eimsRegistration.findFirst({
            where: { companyId, invoiceId },
          });
          const reg = existing
            ? await tx.eimsRegistration.update({
                where: { id: existing.id },
                data: regData,
              })
            : await tx.eimsRegistration.create({ data: regData });

          // Reflect the IRN on the invoice; a draft invoice is
          // posted automatically once fiscalized (FR-BULK-3).
          const invoice = await tx.invoice.findFirst({
            where: { id: invoiceId, companyId },
            select: { status: true },
          });
          await tx.invoice.updateMany({
            where: { id: invoiceId, companyId },
            data: {
              eimsIrn: item.irn ?? null,
              eimsStatus: 'REGISTERED',
              eimsSignedQr: item.signedQR ?? null,
              eimsRegisteredAt: new Date(),
              ...(invoice?.status === 'DRAFT' ? { status: 'PENDING' } : {}),
            },
          });

          await this.recordEimsActivity(
            tx,
            companyId,
            invoiceId,
            'EIMS_BULK_REGISTER',
            `Bulk-registered by MoR callback (conversation=${conversationId}, irn=${item.irn ?? 'n/a'})`,
            'system:callback',
          );
          void reg;
        } else {
          failureCount++;
          const message =
            item.errorMessage ?? item.message ?? 'MoR bulk registration failed';
          const existing = await tx.eimsRegistration.findFirst({
            where: { companyId, invoiceId },
          });
          if (existing) {
            await tx.eimsRegistration.update({
              where: { id: existing.id },
              data: {
                status: 'FAILED',
                errorMessage: String(message).slice(0, 1000),
                responsePayload: JSON.stringify(item),
                attemptCount: { increment: 1 },
              },
            });
          } else {
            await tx.eimsRegistration.create({
              data: {
                companyId,
                invoiceId,
                status: 'FAILED',
                errorMessage: String(message).slice(0, 1000),
                responsePayload: JSON.stringify(item),
                attemptCount: 1,
              },
            });
          }
          await this.recordEimsActivity(
            tx,
            companyId,
            invoiceId,
            'EIMS_BULK_REGISTER_FAILED',
            `Bulk registration failed (conversation=${conversationId}): ${String(message).slice(0, 300)}`,
            'system:callback',
          );
        }
      }

      // FR-BULK-4: overall batch state — COMPLETED, PARTIAL or FAILED.
      const overall =
        status === 'FAILED'
          ? 'FAILED'
          : status === 'COMPLETED'
            ? failureCount > 0
              ? 'PARTIAL'
              : 'COMPLETED'
            : 'PROCESSING';
      await tx.eimsBulkJob.update({
        where: { id: job.id },
        data: {
          status: overall,
          successCount,
          failureCount,
          responsePayload: resultsList.length ? JSON.stringify(resultsList) : null,
          completedAt: overall === 'PROCESSING' ? null : new Date(),
        },
      });

      return { overall, successCount, failureCount };
    });

    return { success: true, data: { conversationId, status, successCount, failureCount } };
  }

  /**
   * FR-BULK-5: authenticated status lookup for a batch by its
   * MoR conversation ID.
   */
  async getBulkJobStatus(companyId: string, conversationId: string) {
    const job = await this.prisma.eimsBulkJob.findFirst({
      where: { companyId, conversationId },
    });
    if (!job) {
      throw new NotFoundException(`Bulk job ${conversationId} not found for company ${companyId}`);
    }
    return { success: true, data: job };
  }

  /**
   * FR-ACC-2: delete a bulk-registration record. Only the
   * Invoicing Manager role (ADMIN in OVDS RBAC) may call this —
   * enforced at the controller boundary.
   */
  async deleteBulkJob(companyId: string, id: string) {
    const job = await this.prisma.eimsBulkJob.findFirst({
      where: { id, companyId },
    });
    if (!job) {
      throw new NotFoundException(`Bulk job ${id} not found for company ${companyId}`);
    }
    await this.prisma.eimsBulkJob.delete({ where: { id } });
    return { success: true };
  }

  /**
   * FR-AUD-1 / FR-ACC-3: read-only audit log of every fiscal
   * action (registration, failure, cancellation, receipt), each
   * entry carrying the acting user, document, description,
   * client IP and timestamp.
   */
  async listAuditLog(
    companyId: string,
    opts?: { model?: string; action?: string; resId?: string; take?: number },
  ) {
    const rows = await this.prisma.eimsAuditLog.findMany({
      where: {
        companyId,
        ...(opts?.action ? { action: opts.action } : {}),
        ...(opts?.model ? { model: opts.model } : {}),
        ...(opts?.resId ? { resId: opts.resId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(opts?.take ?? 200, 1000),
    });
    return { success: true, data: rows };
  }

  // ── Read models for dashboard / registrations ─────────────────────────────────

  async listRegistrations(companyId: string, status?: string) {
    const rows = await this.prisma.eimsRegistration.findMany({
      where: { companyId, ...(status ? { status } : {}) },
      orderBy: { createdAt: 'desc' },
      take: EIMS_REGISTRATIONS_LIMIT,
    });
    return { success: true, data: rows };
  }

  async complianceReadiness(companyId: string) {
    const cfg = this.config;
    const [source, certs, registrations, receipts, failed, pending] = await Promise.all([
      this.prisma.eimsSourceSystem.findFirst({ where: { companyId } }),
      this.prisma.eimsCertificate.findFirst({ where: { companyId, status: 'ISSUED' } }),
      this.prisma.eimsRegistration.count({ where: { companyId } }),
      this.prisma.eimsReceipt.count({ where: { companyId } }),
      this.prisma.eimsRegistration.count({ where: { companyId, status: 'FAILED' } }),
      this.prisma.eimsRegistration.count({ where: { companyId, status: 'PENDING' } }),
    ]);

    const sandbox = this.getClient(companyId).sandbox;

    // Build a step-by-step readiness checklist the UI can render.
    const steps = [
      {
        step: 'source_system',
        title: 'Register Source System',
        description: 'Register your ERP/POS source system with the MoR portal and add credentials here.',
        complete: !!source,
      },
      {
        step: 'source_approved',
        title: 'Source System Approved',
        description: 'MoR officer must approve the registered source system before submissions are accepted.',
        complete: source?.status === 'APPROVED',
      },
      {
        step: 'certificate',
        title: 'Install INSA Certificate',
        description: 'Generate a CSR, submit it to INSA (ica@insa.gov.et) and install the signed certificate.',
        complete: !!certs,
      },
      {
        step: 'first_registration',
        title: 'First Invoice Registration',
        description: 'Submit at least one invoice to the MoR EIMS to verify end-to-end connectivity.',
        complete: registrations > 0,
      },
    ];

    const completedSteps = steps.filter((s) => s.complete).length;
    const progress = Math.round((completedSteps / steps.length) * 100);
    const ready = completedSteps === steps.length;

    return {
      success: true,
      data: {
        // Readiness shape (consumed by useEimsReadiness / Setup tab)
        ready,
        progress,
        steps,
        onboarded: !!source,
        sourceSystemStatus: source?.status ?? null,
        // Dashboard summary shape (consumed by useEimsDashboard / summary cards)
        summary: {
          registered: registrations,
          pending,
          failed,
          receipts,
        },
        // Feature flags from env (consumed by dashboard flag cards)
        sandbox,
        autoRegister: cfg?.get<string>('EIMS_AUTO_REGISTER') === 'true',
        autoReceipt: cfg?.get<string>('EIMS_AUTO_RECEIPT') === 'true',
        verifyResponses: cfg?.get<string>('EIMS_REQUIRE_SIGNATURE_VERIFICATION') === 'true',
        payloadEncryption: cfg?.get<string>('EIMS_PAYLOAD_ENCRYPTION') === 'true',
        submissionMode: sandbox ? 'sandbox' : 'live',
        registrationsCount: registrations,
        receiptsCount: receipts,
      },
    };
  }

  // ── BSP checklist / onboarding / report ──────────────────────────────────────

  async bspChecklist() {
    return { success: true, data: MOR_BSP_CHECKLIST };
  }

  async onboardingChecklist() {
    return { success: true, data: MOR_ONBOARDING_CHECKLIST };
  }

  async bspReport(companyId: string) {
    // Load manually-recorded BSP results and recent registrations/receipts in parallel.
    const [bspResults, registrations, receipts] = await Promise.all([
      this.prisma.eimsBspResult.findMany({
        where: { companyId },
        orderBy: { createdAt: 'desc' },
        take: EIMS_BSP_REPORT_LIMIT,
      }),
      this.prisma.eimsRegistration.findMany({
        where: { companyId, status: 'REGISTERED' },
        select: { id: true, invoiceId: true, irn: true, documentNumber: true, registeredAt: true },
        orderBy: { registeredAt: 'desc' },
        take: EIMS_BSP_REPORT_LIMIT,
      }),
      this.prisma.eimsReceipt.findMany({
        where: { companyId, status: 'REGISTERED' },
        select: { id: true, invoiceId: true, receiptIrn: true, receiptNumber: true, receiptType: true, registeredAt: true },
        orderBy: { registeredAt: 'desc' },
        take: 50,
      }),
    ]);

    // Group manual results by testCaseId.
    const resultsByCase = new Map<string, typeof bspResults[number][]>();
    for (const r of bspResults) {
      const existing = resultsByCase.get(r.testCaseId) ?? [];
      existing.push(r);
      resultsByCase.set(r.testCaseId, existing);
    }

    // Merge static checklist with live execution evidence.
    const testExecutions = MOR_BSP_CHECKLIST.map((tc: any) => {
      const manualResults = resultsByCase.get(tc.id) ?? [];
      const passed = manualResults.some((r) => r.result === 'PASS');
      const executionCount = manualResults.length;

      // Attach evidence: IRNs from manual results + relevant live registrations/receipts.
      const evidence: Array<{ irn?: string | null; documentNumber?: string | null; receiptIrn?: string | null; date?: Date | null }> = [];

      for (const r of manualResults) {
        if (r.irn || r.documentNumber) {
          evidence.push({ irn: r.irn, documentNumber: r.documentNumber });
        }
      }

      // For invoice-registration test cases, attach the first matching registration IRN.
      if (tc.category === 'Invoice Registration' || tc.category === 'Cancellation') {
        for (const reg of registrations.slice(0, 3)) {
          if (!evidence.some((e) => e.irn === reg.irn)) {
            evidence.push({ irn: reg.irn, documentNumber: reg.documentNumber, date: reg.registeredAt });
          }
        }
      }

      // For receipt test cases, attach receipt IRNs.
      if (tc.category === 'Receipt Registration') {
        const type = tc.id === 'IRC-P04' ? 'WITHHOLDING' : 'SALES';
        for (const rec of receipts.filter((r) => r.receiptType === type).slice(0, 2)) {
          evidence.push({ receiptIrn: rec.receiptIrn, documentNumber: rec.receiptNumber, date: rec.registeredAt });
        }
      }

      return {
        ...tc,
        executionCount,
        passed,
        evidence: evidence.slice(0, 5),
      };
    });

    const totalTests = testExecutions.length;
    const passedCount = testExecutions.filter((t: any) => t.passed).length;
    // Automated tests with live evidence (registrations/receipts) also count as passing.
    const livePassCount = testExecutions.filter((t: any) => !t.passed && t.automated && t.evidence.some((e: any) => e.irn || e.receiptIrn)).length;
    const effectivePassed = passedCount + livePassCount;
    const pending = totalTests - effectivePassed;

    return {
      success: true,
      data: {
        testExecutions,
        summary: {
          totalTests,
          passed: effectivePassed,
          pending,
          readinessScore: Math.round((effectivePassed / totalTests) * 100),
        },
        // Raw rows kept for backward compat
        registrations,
      },
    };
  }

  async recordBspResult(companyId: string, dto: { testCaseId: string; documentNumber?: string; irn?: string; result: 'PASS' | 'FAIL'; notes?: string }) {
    const record = await this.prisma.eimsBspResult.create({
      data: {
        companyId,
        testCaseId: dto.testCaseId,
        documentNumber: dto.documentNumber,
        irn: dto.irn,
        result: dto.result,
        notes: dto.notes,
      },
    });
    this.logger.log(`BSP result recorded: ${dto.testCaseId} = ${dto.result}`);
    return { success: true, data: record };
  }

  // ── Source system sub-resources ──────────────────────────────────────────────

  async updateSourceSystemStatus(companyId: string, id: string, status: string) {
    const record = await this.prisma.eimsSourceSystem.findFirst({ where: { id, companyId } });
    if (!record) throw new NotFoundException(`Source system ${id} not found`);
    const updated = await this.prisma.eimsSourceSystem.update({ where: { id }, data: { status } });
    return { success: true, data: updated };
  }

  async updateSourceSystemCredentials(companyId: string, id: string, dto: Record<string, string>) {
    const record = await this.prisma.eimsSourceSystem.findFirst({ where: { id, companyId } });
    if (!record) throw new NotFoundException(`Source system ${id} not found`);
    const updated = await this.prisma.eimsSourceSystem.update({ where: { id }, data: dto });
    return { success: true, data: updated };
  }

  async updateSourceSystemStep(companyId: string, id: string, step: string) {
    const record = await this.prisma.eimsSourceSystem.findFirst({ where: { id, companyId } });
    if (!record) throw new NotFoundException(`Source system ${id} not found`);
    const updated = await this.prisma.eimsSourceSystem.update({ where: { id }, data: { status: step } });
    return { success: true, data: updated };
  }

  async listEnterprises(companyId: string) {
    const sources = await this.prisma.eimsSourceSystem.findMany({
      where: { companyId },
      select: { enterpriseId: true, enterpriseName: true },
    });
    const seen = new Map<string, string>();
    for (const s of sources) {
      if (s.enterpriseId) {
        seen.set(s.enterpriseId, s.enterpriseName || s.enterpriseId);
      }
    }
    return { success: true, data: [...seen.entries()].map(([id, name]) => ({ id, name })) };
  }

  async listEstablishments(companyId: string, enterpriseId: string) {
    const sources = await this.prisma.eimsSourceSystem.findMany({
      where: { companyId, enterpriseId },
      select: { establishmentId: true, establishmentName: true },
    });
    const seen = new Map<string, string>();
    for (const s of sources) {
      if (s.establishmentId) {
        seen.set(s.establishmentId, s.establishmentName || s.establishmentId);
      }
    }
    return { success: true, data: [...seen.entries()].map(([id, name]) => ({ id, name })) };
  }

  // ── Certificates ─────────────────────────────────────────────────────────────

  async listCertificates(companyId: string) {
    return this.certificates.listCertificates(companyId);
  }

  async generateCsr(companyId: string, dto: {
    tin: string;
    systemNumber: string;
    organizationName: string;
    email: string;
    organizationalUnitName?: string;
    countryName?: string;
    stateOrProvinceName?: string;
    localityName?: string;
    sourceSystemId?: string;
  }) {
    return this.certificates.generateCsr(companyId, dto);
  }

  async installCertificate(companyId: string, id: string, certificatePem: string) {
    return this.certificates.installCertificate(companyId, id, certificatePem);
  }

  async submitCsr(companyId: string, id: string, csrPem: string) {
    return this.certificates.submitCsr(companyId, id, csrPem);
  }

  async certificateExpiryCheck(companyId: string) {
    return this.certificates.certificateExpiryCheck(companyId);
  }

  // ── Invoice retry & registrations ────────────────────────────────────────────

  async retryInvoice(companyId: string, invoiceId: string) {
    const existing = await this.prisma.eimsRegistration.findFirst({
      where: { companyId, invoiceId },
    });
    if (!existing) throw new NotFoundException(`No registration found for invoice ${invoiceId}`);
    if (existing.status === 'REGISTERED') {
      throw new BadRequestException(`Invoice ${invoiceId} is already successfully registered with the MoR (IRN: ${existing.irn})`);
    }
    // Re-run the full registration flow — this is a real retry, not a status flip.
    return this.registerSalesInvoice(companyId, invoiceId, undefined, 'system:retry');
  }

  async listInvoiceRegistrations(companyId: string, invoiceId: string) {
    const rows = await this.prisma.eimsRegistration.findMany({
      where: { companyId, invoiceId },
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, data: rows };
  }

  // ── Receipts list ────────────────────────────────────────────────────────────

  async listReceipts(companyId: string, invoiceId?: string) {
    const rows = await this.prisma.eimsReceipt.findMany({
      where: { companyId, ...(invoiceId ? { invoiceId } : {}) },
      orderBy: { createdAt: 'desc' },
      take: EIMS_RECEIPTS_LIMIT,
    });
    return { success: true, data: rows };
  }

  /**
   * Resolve a reporting window from the request.
   *
   * A date-only upper bound such as "2026-08-31" parses to midnight, which would
   * silently drop every invoice issued later that day and under-report the
   * period. Date-only bounds are therefore extended to the end of the day.
   */
  private resolveReportPeriod(startInput: string, endInput: string): { periodStart: Date; periodEnd: Date } {
    const periodStart = new Date(startInput);
    const periodEnd = new Date(endInput);

    if (Number.isNaN(periodStart.getTime()) || Number.isNaN(periodEnd.getTime())) {
      throw new BadRequestException('periodStart and periodEnd must be valid ISO-8601 dates');
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(endInput.trim())) {
      periodEnd.setUTCHours(23, 59, 59, 999);
    }

    if (periodStart.getTime() > periodEnd.getTime()) {
      throw new BadRequestException('periodStart must be on or before periodEnd');
    }

    return { periodStart, periodEnd };
  }

/**
   * When the caller supplies its own totals, treat them strictly as a checksum
   * against the server-side aggregation. A mismatch means the client's view of
   * the ledger has drifted, so the filing is refused rather than silently
   * corrected — the discrepancy is a reconciliation bug worth surfacing.
   */
  private assertSummaryChecksum(
    dto: SubmitInvoiceSummaryReportDto,
    serverCount: number,
    totals: { invoiceValue: Prisma.Decimal; taxValue: Prisma.Decimal; valueWithTax: Prisma.Decimal },
  ): void {
    const mismatches: string[] = [];

    const compare = (label: string, claimed: string | undefined | null, actual: Prisma.Decimal): void => {
      if (claimed === undefined || claimed === null || `${claimed}`.trim() === '') return;
      let claimedDec: Prisma.Decimal;
      try {
        claimedDec = new Prisma.Decimal(claimed);
      } catch {
        mismatches.push(`${label}: "${claimed}" is not a valid decimal`);
        return;
      }
      if (!claimedDec.equals(actual)) {
        mismatches.push(`${label}: client sent ${claimedDec.toFixed(2)}, ledger holds ${actual.toFixed(2)}`);
      }
    };

    if (dto.totalInvoiceCount !== undefined && dto.totalInvoiceCount !== null && dto.totalInvoiceCount !== serverCount) {
      mismatches.push(`totalInvoiceCount: client sent ${dto.totalInvoiceCount}, ledger holds ${serverCount}`);
    }
    compare('totalInvoiceValue', dto.totalInvoiceValue, totals.invoiceValue);
    compare('totalTaxValue', dto.totalTaxValue, totals.taxValue);
    compare('totalValueWithTax', dto.totalValueWithTax, totals.valueWithTax);

    if (mismatches.length > 0) {
      throw new UnprocessableEntityException({
        message: 'Invoice summary totals do not match the OVDS ledger; refusing to file with the MoR.',
        mismatches,
      });
    }
  }

  /**
   * Compile and file an invoice summary report with the MoR.
   *
   * Both the totals and the per-invoice list are aggregated server-side from the
   * OVDS ledger via the data mapping registry, and the seller identity is read from
   * the tenant's own record plus its approved source system. Nothing that determines
   * the declared tax position is taken from the request body, so a tampered or
   * stale client cannot under-report VAT or file under another taxpayer's TIN.
   */
  async submitInvoiceSummaryReport(companyId: string, dto: SubmitInvoiceSummaryReportDto) {
    const { periodStart, periodEnd } = this.resolveReportPeriod(dto.periodStart, dto.periodEnd);

    // Build the complete MoR payload using the data mapping registry
    const morRequest = await this.registry.buildSummaryReportPayload(
      companyId,
      periodStart,
      periodEnd,
      dto.reportType,
    );

    // Validate the checksum if client provided totals
    const _company = await this.prisma.company.findFirst({
      where: { id: companyId },
      select: { name: true, tin: true },
    });

    // Get the summary from the registry for validation
    const summary = await this.registry.compileSummaryReport(companyId, periodStart, periodEnd, dto.reportType);

    this.assertSummaryChecksum(dto, summary.invoiceCount, {
      invoiceValue: new Prisma.Decimal(summary.totalInvoiceValue),
      taxValue: new Prisma.Decimal(summary.totalTaxValue),
      valueWithTax: new Prisma.Decimal(summary.totalValueWithTax),
    });

    this.logger.log(
      `Compiled invoice summary for company ${companyId}: ${dto.reportType} ` +
        `${periodStart.toISOString()} → ${periodEnd.toISOString()} — ` +
        `${summary.invoiceCount} invoice(s), tax ${summary.totalTaxValue.toFixed(2)}`,
    );

    const summaryContext = {
      reportType: dto.reportType,
      periodStart,
      periodEnd,
      sellerTin: morRequest.SellerDetails.Tin,
      sellerLegalName: morRequest.SellerDetails.LegalName,
      totalInvoiceCount: summary.invoiceCount,
      totalInvoiceValue: new Prisma.Decimal(summary.totalInvoiceValue),
      totalTaxValue: new Prisma.Decimal(summary.totalTaxValue),
      totalValueWithTax: new Prisma.Decimal(summary.totalValueWithTax),
    };

    let res: Awaited<ReturnType<MorEimsClient['submitInvoiceSummaryReport']>>;
    try {
      res = await this.getClient(companyId).submitInvoiceSummaryReport(morRequest as unknown as Record<string, unknown>);
    } catch (err) {
      await this.persistSummaryFailure(companyId, summaryContext, morRequest, err);
      throw err;
    }

    const sandbox = this.getClient(companyId).sandbox;
    const saved = await this.prisma.eimsSummaryReport.create({
      data: {
        companyId,
        reportType: summaryContext.reportType,
        periodStart,
        periodEnd,
        sellerTin: summaryContext.sellerTin,
        sellerLegalName: summaryContext.sellerLegalName,
        totalInvoiceCount: summary.invoiceCount,
        totalInvoiceValue: summaryContext.totalInvoiceValue,
        totalTaxValue: summaryContext.totalTaxValue,
        totalValueWithTax: summaryContext.totalValueWithTax,
        requestPayload: JSON.stringify(morRequest),
        responsePayload: JSON.stringify(res.body),
        reportReference: res.body.reportReference,
        status: res.body.status === 'REGISTERED' ? 'REGISTERED' : 'PENDING',
        submissionMode: sandbox ? 'sandbox' : 'live',
        submittedAt: new Date(res.body.ackDate),
      },
    });

    this.logger.log(`Invoice summary report submitted successfully: ${saved.reportReference} (${saved.submissionMode})`);
    return { success: true, data: saved, mor: res.body };
  }

  /**
   * Record a failed filing against the real compiled figures.
   *
   * Writing zeros and an "UNKNOWN" seller here would corrupt the compliance
   * ledger, because a failed MONTHLY filing would be indistinguishable from a
   * genuinely empty period during an audit.
   */
  private async persistSummaryFailure(
    companyId: string,
    context: {
      reportType: string;
      periodStart: Date;
      periodEnd: Date;
      sellerTin: string;
      sellerLegalName: string;
      totalInvoiceCount: number;
      totalInvoiceValue: Prisma.Decimal;
      totalTaxValue: Prisma.Decimal;
      totalValueWithTax: Prisma.Decimal;
    },
    request: unknown,
    err: unknown,
  ) {
    const message = err instanceof MorEimsError ? err.message : String(err);
    await this.prisma.eimsSummaryReport.create({
      data: {
        companyId,
        reportType: context.reportType,
        periodStart: context.periodStart,
        periodEnd: context.periodEnd,
        sellerTin: context.sellerTin,
        sellerLegalName: context.sellerLegalName,
        totalInvoiceCount: context.totalInvoiceCount,
        totalInvoiceValue: context.totalInvoiceValue,
        totalTaxValue: context.totalTaxValue,
        totalValueWithTax: context.totalValueWithTax,
        status: 'FAILED',
        errorMessage: message.slice(0, 1000),
        requestPayload: JSON.stringify(request),
      },
    });
  }

  // ── Cyber Audit ──────────────────────────────────────────────────────────────

  async listCyberAudits(companyId: string) {
    const rows = await this.prisma.cyberAudit.findMany({
      where: { companyId },
      include: {
        _count: { select: { metrics: true, findings: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, data: rows };
  }

  async getCyberAudit(companyId: string, id: string) {
    const row = await this.prisma.cyberAudit.findFirst({
      where: { id, companyId },
      include: { metrics: true, findings: true },
    });
    if (!row) throw new NotFoundException(`Cyber audit ${id} not found`);
    return { success: true, data: row };
  }

  async createCyberAudit(companyId: string, dto: {
    title: string;
    description?: string;
    conductedBy?: string;
  }) {
    const row = await this.prisma.cyberAudit.create({
      data: {
        companyId,
        title: dto.title,
        description: dto.description,
        conductedBy: dto.conductedBy,
        status: 'SCHEDULED',
      },
    });

    // Pre-populate metrics from the INSA checklist so the auditor just fills in results.
    if (Array.isArray(INSA_COMPLIANCE_CHECKLIST) && INSA_COMPLIANCE_CHECKLIST.length > 0) {
      await this.prisma.cyberAuditMetric.createMany({
        data: (INSA_COMPLIANCE_CHECKLIST as Array<{
          id: string; area: string; metric: string; requirement: string; explanation?: string;
        }>).map((item) => ({
          auditId: row.id,
          areaNumber: item.id.split('.')[0] ?? item.id,
          areaName: item.area,
          metricNumber: item.id,
          metricName: item.metric,
          requirement: item.requirement,
          explanation: item.explanation ?? null,
          status: 'PENDING',
        })),
      });
    }

    return { success: true, data: row };
  }

  async updateCyberAudit(companyId: string, id: string, dto: {
    title?: string; description?: string; conductedBy?: string;
  }) {
    const row = await this.prisma.cyberAudit.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Cyber audit ${id} not found`);
    const updated = await this.prisma.cyberAudit.update({
      where: { id },
      data: {
        title: dto.title,
        description: dto.description,
        conductedBy: dto.conductedBy,
      },
    });
    return { success: true, data: updated };
  }

  async deleteCyberAudit(companyId: string, id: string) {
    const row = await this.prisma.cyberAudit.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Cyber audit ${id} not found`);
    await this.prisma.cyberAudit.delete({ where: { id } });
    return { success: true };
  }

  async startCyberAudit(companyId: string, id: string) {
    const row = await this.prisma.cyberAudit.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Cyber audit ${id} not found`);
    const updated = await this.prisma.cyberAudit.update({
      where: { id },
      data: { status: 'IN_PROGRESS', startedAt: new Date() },
    });
    return { success: true, data: updated };
  }

  async completeCyberAudit(companyId: string, id: string) {
    const row = await this.prisma.cyberAudit.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Cyber audit ${id} not found`);
    const updated = await this.prisma.cyberAudit.update({
      where: { id },
      data: { status: 'COMPLETED', completedAt: new Date() },
    });
    return { success: true, data: updated };
  }

  async getCyberAuditChecklist() {
    return {
      success: true,
      data: {
        checklist: INSA_COMPLIANCE_CHECKLIST,
        summary: getInsaComplianceSummary(),
      },
    };
  }

  async getCyberAuditSummary(companyId: string, id: string) {
    const row = await this.prisma.cyberAudit.findFirst({
      where: { id, companyId },
      include: {
        metrics: { select: { status: true } },
        findings: { select: { severity: true, status: true } },
      },
    });
    if (!row) throw new NotFoundException(`Cyber audit ${id} not found`);

    const totalMetrics = row.metrics.length;
    const compliant = row.metrics.filter((m) => m.status === 'COMPLIANT').length;
    const nonCompliant = row.metrics.filter((m) => m.status === 'NON_COMPLIANT').length;
    const partial = row.metrics.filter((m) => m.status === 'PARTIAL').length;
    const score = totalMetrics > 0 ? Math.round(((compliant + partial * 0.5) / totalMetrics) * 100) : 0;

    const findingsBySeverity = {
      CRITICAL: row.findings.filter((f) => f.severity === 'CRITICAL').length,
      HIGH: row.findings.filter((f) => f.severity === 'HIGH').length,
      MEDIUM: row.findings.filter((f) => f.severity === 'MEDIUM').length,
      LOW: row.findings.filter((f) => f.severity === 'LOW').length,
    };
    const openFindings = row.findings.filter((f) => f.status === 'OPEN').length;

    return {
      success: true,
      data: {
        auditId: id,
        status: row.status,
        score,
        totalMetrics,
        compliant,
        nonCompliant,
        partial,
        findingsBySeverity,
        openFindings,
      },
    };
  }

  async getCyberAuditMetrics(companyId: string, id: string) {
    const row = await this.prisma.cyberAudit.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Cyber audit ${id} not found`);
    const metrics = await this.prisma.cyberAuditMetric.findMany({
      where: { auditId: id },
      orderBy: [{ areaNumber: 'asc' }, { metricNumber: 'asc' }],
    });
    return { success: true, data: metrics };
  }

  async updateCyberAuditMetric(companyId: string, auditId: string, metricId: string, dto: {
    status?: string;
    evidence?: string;
    remarks?: string;
  }) {
    const audit = await this.prisma.cyberAudit.findFirst({ where: { id: auditId, companyId } });
    if (!audit) throw new NotFoundException(`Cyber audit ${auditId} not found`);
    const updated = await this.prisma.cyberAuditMetric.update({
      where: { id: metricId },
      data: {
        status: dto.status,
        evidence: dto.evidence,
        remarks: dto.remarks,
      },
    });
    return { success: true, data: updated };
  }

  async getCyberAuditFindings(companyId: string, id: string) {
    const row = await this.prisma.cyberAudit.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Cyber audit ${id} not found`);
    const findings = await this.prisma.cyberAuditFinding.findMany({
      where: { auditId: id },
      orderBy: [{ severity: 'asc' }, { createdAt: 'desc' }],
    });
    return { success: true, data: findings };
  }

  async createCyberAuditFinding(companyId: string, auditId: string, dto: {
    severity: string;
    title: string;
    description: string;
    remediation?: string;
    assignedTo?: string;
    metricId?: string;
  }) {
    const audit = await this.prisma.cyberAudit.findFirst({ where: { id: auditId, companyId } });
    if (!audit) throw new NotFoundException(`Cyber audit ${auditId} not found`);
    const row = await this.prisma.cyberAuditFinding.create({
      data: {
        auditId,
        severity: dto.severity,
        title: dto.title,
        description: dto.description,
        remediation: dto.remediation,
        assignedTo: dto.assignedTo,
        metricId: dto.metricId,
        status: 'OPEN',
      },
    });
    return { success: true, data: row };
  }

  async updateCyberAuditFinding(companyId: string, auditId: string, findingId: string, dto: {
    severity?: string;
    title?: string;
    description?: string;
    remediation?: string;
    status?: string;
    assignedTo?: string;
  }) {
    const audit = await this.prisma.cyberAudit.findFirst({ where: { id: auditId, companyId } });
    if (!audit) throw new NotFoundException(`Cyber audit ${auditId} not found`);
    const updated = await this.prisma.cyberAuditFinding.update({
      where: { id: findingId },
      data: {
        severity: dto.severity,
        title: dto.title,
        description: dto.description,
        remediation: dto.remediation,
        status: dto.status,
        assignedTo: dto.assignedTo,
        resolvedAt: dto.status === 'RESOLVED' ? new Date() : undefined,
      },
    });
    return { success: true, data: updated };
  }

  async deleteCyberAuditFinding(companyId: string, auditId: string, findingId: string) {
    const audit = await this.prisma.cyberAudit.findFirst({ where: { id: auditId, companyId } });
    if (!audit) throw new NotFoundException(`Cyber audit ${auditId} not found`);
    await this.prisma.cyberAuditFinding.delete({ where: { id: findingId } });
    return { success: true };
  }

  // ── Master Compliance Checklist ──────────────────────────────────────────────

  private buildMasterComplianceTemplate() {
    // Sections derived from the MoR BSP Master Compliance Checklist document.
    const sections: Array<{ sectionKey: string; items: Array<{ itemKey: string; itemText: string }> }> = [
      {
        sectionKey: 'GENERAL',
        items: [
          { itemKey: 'G01', itemText: 'BSP software name and version are documented' },
          { itemKey: 'G02', itemText: 'Hosting environment (on-premise / cloud / hybrid) declared' },
          { itemKey: 'G03', itemText: 'System architecture diagram provided' },
          { itemKey: 'G04', itemText: 'Previous MoR test reports referenced' },
        ],
      },
      {
        sectionKey: 'INVOICE_REGISTRATION',
        items: [
          { itemKey: 'IR01', itemText: 'B2C invoice registration (no buyer TIN required)' },
          { itemKey: 'IR02', itemText: 'B2B invoice registration (buyer TIN & legal name required)' },
          { itemKey: 'IR03', itemText: 'Credit memo (CRN) linked to original IRN' },
          { itemKey: 'IR04', itemText: 'Debit memo (DBN) linked to original IRN' },
          { itemKey: 'IR05', itemText: 'IRN returned and QR code generated' },
          { itemKey: 'IR06', itemText: 'Signed invoice and invoice signature returned' },
        ],
      },
      {
        sectionKey: 'RECEIPT_REGISTRATION',
        items: [
          { itemKey: 'RR01', itemText: 'Sales receipt (SREC) linked to registered IRN' },
          { itemKey: 'RR02', itemText: 'Withholding receipt (TWHT/IWHT) linked to registered IRN' },
          { itemKey: 'RR03', itemText: 'Receipt IRN returned' },
        ],
      },
      {
        sectionKey: 'CANCELLATION',
        items: [
          { itemKey: 'CN01', itemText: 'Invoice cancellation with reason code' },
          { itemKey: 'CN02', itemText: 'Duplicate cancellation rejected' },
          { itemKey: 'CN03', itemText: 'Cancellation of non-existent IRN rejected' },
        ],
      },
      {
        sectionKey: 'SECURITY',
        items: [
          { itemKey: 'SC01', itemText: 'TLS 1.3+ enforced for all API traffic' },
          { itemKey: 'SC02', itemText: 'SHA512withRSA request signing implemented' },
          { itemKey: 'SC03', itemText: 'INSA certificate installed and not expired' },
          { itemKey: 'SC04', itemText: 'Payload encryption enabled (EIMS_PAYLOAD_ENCRYPTION)' },
        ],
      },
      {
        sectionKey: 'OFFLINE_RESILIENCE',
        items: [
          { itemKey: 'OF01', itemText: 'Offline invoices stored encrypted locally' },
          { itemKey: 'OF02', itemText: 'Auto-sync within SLA window on connectivity restore' },
          { itemKey: 'OF03', itemText: 'Offline sync status visible to operator' },
        ],
      },
    ];
    return sections;
  }

  async listMasterCompliance(companyId: string) {
    const rows = await this.prisma.masterComplianceChecklist.findMany({
      where: { companyId },
      include: { _count: { select: { items: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, data: rows };
  }

  async getMasterCompliance(companyId: string, id: string) {
    const row = await this.prisma.masterComplianceChecklist.findFirst({
      where: { id, companyId },
      include: { items: { orderBy: [{ sectionKey: 'asc' }, { itemKey: 'asc' }] } },
    });
    if (!row) throw new NotFoundException(`Master compliance checklist ${id} not found`);
    return { success: true, data: row };
  }

  async createMasterCompliance(companyId: string, dto: {
    title: string;
    bspName?: string;
    bspTin?: string;
    testingLocation?: string;
    systemType?: string;
    systemName?: string;
  }) {
    const row = await this.prisma.masterComplianceChecklist.create({
      data: { companyId, title: dto.title, bspName: dto.bspName, bspTin: dto.bspTin,
        testingLocation: dto.testingLocation, systemType: dto.systemType, systemName: dto.systemName,
        status: 'DRAFT' },
    });

    // Pre-populate items from the BSP template.
    const sections = this.buildMasterComplianceTemplate();
    const items = sections.flatMap((sec) =>
      sec.items.map((item) => ({
        checklistId: row.id,
        sectionKey: sec.sectionKey,
        itemKey: item.itemKey,
        itemText: item.itemText,
        status: 'PENDING',
      })),
    );
    await this.prisma.masterComplianceItem.createMany({ data: items });

    return { success: true, data: row };
  }

  async updateMasterCompliance(companyId: string, id: string, dto: {
    title?: string; status?: string; bspName?: string; bspTin?: string;
    testingLocation?: string; systemType?: string; systemName?: string;
    hostingType?: string; versionBuild?: string; testedEnv?: string;
    testerName?: string; testerSignature?: string;
    testDate?: string; releaseDate?: string;
  }) {
    const row = await this.prisma.masterComplianceChecklist.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Master compliance checklist ${id} not found`);
    const updated = await this.prisma.masterComplianceChecklist.update({
      where: { id },
      data: {
        title: dto.title,
        status: dto.status,
        bspName: dto.bspName,
        bspTin: dto.bspTin,
        testingLocation: dto.testingLocation,
        systemType: dto.systemType,
        systemName: dto.systemName,
        hostingType: dto.hostingType,
        versionBuild: dto.versionBuild,
        testedEnv: dto.testedEnv,
        testerName: dto.testerName,
        testerSignature: dto.testerSignature,
        testDate: dto.testDate ? new Date(dto.testDate) : undefined,
        releaseDate: dto.releaseDate ? new Date(dto.releaseDate) : undefined,
      },
    });
    return { success: true, data: updated };
  }

  async deleteMasterCompliance(companyId: string, id: string) {
    const row = await this.prisma.masterComplianceChecklist.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Master compliance checklist ${id} not found`);
    await this.prisma.masterComplianceChecklist.delete({ where: { id } });
    return { success: true };
  }

  async listMasterComplianceItems(companyId: string, id: string) {
    const row = await this.prisma.masterComplianceChecklist.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Master compliance checklist ${id} not found`);
    const items = await this.prisma.masterComplianceItem.findMany({
      where: { checklistId: id },
      orderBy: [{ sectionKey: 'asc' }, { itemKey: 'asc' }],
    });
    return { success: true, data: items };
  }

  async updateMasterComplianceItem(companyId: string, checklistId: string, itemId: string, dto: {
    status?: string;
    resultData?: string;
    remarks?: string;
  }) {
    const row = await this.prisma.masterComplianceChecklist.findFirst({ where: { id: checklistId, companyId } });
    if (!row) throw new NotFoundException(`Master compliance checklist ${checklistId} not found`);
    const updated = await this.prisma.masterComplianceItem.update({
      where: { id: itemId },
      data: { status: dto.status, resultData: dto.resultData, remarks: dto.remarks },
    });
    return { success: true, data: updated };
  }

  async getMasterComplianceTemplate() {
    return { success: true, data: this.buildMasterComplianceTemplate() };
  }

  async getMasterComplianceSummary(companyId: string) {
    const rows = await this.prisma.masterComplianceChecklist.findMany({
      where: { companyId },
      include: { _count: { select: { items: true } } },
    });
    const total = rows.length;
    const completed = rows.filter((r) => r.status === 'COMPLETED').length;
    const inProgress = rows.filter((r) => r.status === 'IN_PROGRESS').length;
    return {
      success: true,
      data: { total, completed, inProgress, draft: total - completed - inProgress },
    };
  }

  // ── Accreditation Checklist ───────────────────────────────────────────────────

  private buildAccreditationTemplate() {
    // Sections from MoR "Directive No. 1142/2026 — Sales Registration Systems".
    const sections: Array<{ sectionKey: string; items: Array<{ itemKey: string; itemText: string }> }> = [
      {
        sectionKey: 'SOFTWARE_DATA',
        items: [
          { itemKey: 'SD01', itemText: 'Software type declared (ERP / POS / Hybrid)' },
          { itemKey: 'SD02', itemText: 'Software name and version number provided' },
          { itemKey: 'SD03', itemText: 'Version/build string matches deployed artefact' },
        ],
      },
      {
        sectionKey: 'PROVIDER_INFO',
        items: [
          { itemKey: 'PI01', itemText: 'Provider/manufacturer contact name and company' },
          { itemKey: 'PI02', itemText: 'Provider address, mobile, telephone, email provided' },
          { itemKey: 'PI03', itemText: 'Provider position / title stated' },
        ],
      },
      {
        sectionKey: 'SOFTWARE_OWNER',
        items: [
          { itemKey: 'SO01', itemText: 'Software owner/developer legal name provided' },
          { itemKey: 'SO02', itemText: 'Owner address, city, country, telephone provided' },
          { itemKey: 'SO03', itemText: 'Owner contact name and web/email provided' },
        ],
      },
      {
        sectionKey: 'FUNCTIONAL_REQUIREMENTS',
        items: [
          { itemKey: 'FR01', itemText: 'Invoice issuance (B2C and B2B)' },
          { itemKey: 'FR02', itemText: 'Credit and debit memo issuance' },
          { itemKey: 'FR03', itemText: 'Invoice cancellation flow' },
          { itemKey: 'FR04', itemText: 'Receipt registration (sales and withholding)' },
          { itemKey: 'FR05', itemText: 'IRN display and scannable QR code on printout' },
          { itemKey: 'FR06', itemText: 'Offline mode with encrypted local storage and auto-sync' },
        ],
      },
      {
        sectionKey: 'SECURITY_REQUIREMENTS',
        items: [
          { itemKey: 'SR01', itemText: 'TLS 1.3+ on all API endpoints' },
          { itemKey: 'SR02', itemText: 'INSA certificate-based request signing' },
          { itemKey: 'SR03', itemText: 'Access control — role-based (ADMIN, FINANCE)' },
          { itemKey: 'SR04', itemText: 'Audit trail for all invoice operations' },
          { itemKey: 'SR05', itemText: 'Data encrypted at rest (certificates, keys)' },
        ],
      },
      {
        sectionKey: 'OVERALL_ASSESSMENT',
        items: [
          { itemKey: 'OA01', itemText: 'System strengths documented' },
          { itemKey: 'OA02', itemText: 'Non-conformities listed with remediation plan' },
          { itemKey: 'OA03', itemText: 'Observations noted' },
          { itemKey: 'OA04', itemText: 'Final decision: RECOMMENDED / NOT_RECOMMENDED / WITH_CONDITIONS' },
        ],
      },
    ];
    return sections;
  }

  async listAccreditations(companyId: string) {
    const rows = await this.prisma.accreditationChecklist.findMany({
      where: { companyId },
      include: { _count: { select: { items: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, data: rows };
  }

  async getAccreditation(companyId: string, id: string) {
    const row = await this.prisma.accreditationChecklist.findFirst({
      where: { id, companyId },
      include: { items: { orderBy: [{ sectionKey: 'asc' }, { itemKey: 'asc' }] } },
    });
    if (!row) throw new NotFoundException(`Accreditation checklist ${id} not found`);
    return { success: true, data: row };
  }

  async createAccreditation(companyId: string, dto: {
    title: string;
    softwareType?: string;
    softwareName?: string;
    softwareVersion?: string;
    providerCompanyName?: string;
    providerContactName?: string;
  }) {
    const row = await this.prisma.accreditationChecklist.create({
      data: {
        companyId,
        title: dto.title,
        softwareType: dto.softwareType,
        softwareName: dto.softwareName,
        softwareVersion: dto.softwareVersion,
        providerCompanyName: dto.providerCompanyName,
        providerContactName: dto.providerContactName,
        status: 'DRAFT',
      },
    });

    // Pre-populate items from the accreditation template.
    const sections = this.buildAccreditationTemplate();
    const items = sections.flatMap((sec) =>
      sec.items.map((item) => ({
        checklistId: row.id,
        sectionKey: sec.sectionKey,
        itemKey: item.itemKey,
        itemText: item.itemText,
        status: 'PENDING',
      })),
    );
    await this.prisma.accreditationItem.createMany({ data: items });

    return { success: true, data: row };
  }

  async updateAccreditation(companyId: string, id: string, dto: {
    title?: string; status?: string; dateOfAdmission?: string; dateOfReport?: string;
    softwareType?: string; softwareName?: string; softwareVersion?: string;
    providerContactName?: string; providerCompanyName?: string; providerPosition?: string;
    providerAddress?: string; providerMobile?: string; providerTelephone?: string;
    providerFax?: string; providerEmail?: string;
    ownerLegalName?: string; ownerAddress?: string; ownerCity?: string;
    ownerCountry?: string; ownerTelephone?: string; ownerContactName?: string; ownerWebEmail?: string;
    strengths?: string; nonConformities?: string; observations?: string;
    finalDecision?: string; conditionDetails?: string; signatures?: string;
  }) {
    const row = await this.prisma.accreditationChecklist.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Accreditation checklist ${id} not found`);
    const updated = await this.prisma.accreditationChecklist.update({
      where: { id },
      data: {
        title: dto.title,
        status: dto.status,
        dateOfAdmission: dto.dateOfAdmission ? new Date(dto.dateOfAdmission) : undefined,
        dateOfReport: dto.dateOfReport ? new Date(dto.dateOfReport) : undefined,
        softwareType: dto.softwareType,
        softwareName: dto.softwareName,
        softwareVersion: dto.softwareVersion,
        providerContactName: dto.providerContactName,
        providerCompanyName: dto.providerCompanyName,
        providerPosition: dto.providerPosition,
        providerAddress: dto.providerAddress,
        providerMobile: dto.providerMobile,
        providerTelephone: dto.providerTelephone,
        providerFax: dto.providerFax,
        providerEmail: dto.providerEmail,
        ownerLegalName: dto.ownerLegalName,
        ownerAddress: dto.ownerAddress,
        ownerCity: dto.ownerCity,
        ownerCountry: dto.ownerCountry,
        ownerTelephone: dto.ownerTelephone,
        ownerContactName: dto.ownerContactName,
        ownerWebEmail: dto.ownerWebEmail,
        strengths: dto.strengths,
        nonConformities: dto.nonConformities,
        observations: dto.observations,
        finalDecision: dto.finalDecision,
        conditionDetails: dto.conditionDetails,
        signatures: dto.signatures,
      },
    });
    return { success: true, data: updated };
  }

  async deleteAccreditation(companyId: string, id: string) {
    const row = await this.prisma.accreditationChecklist.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Accreditation checklist ${id} not found`);
    await this.prisma.accreditationChecklist.delete({ where: { id } });
    return { success: true };
  }

  async listAccreditationItems(companyId: string, id: string) {
    const row = await this.prisma.accreditationChecklist.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException(`Accreditation checklist ${id} not found`);
    const items = await this.prisma.accreditationItem.findMany({
      where: { checklistId: id },
      orderBy: [{ sectionKey: 'asc' }, { itemKey: 'asc' }],
    });
    return { success: true, data: items };
  }

  async updateAccreditationItem(companyId: string, checklistId: string, itemId: string, dto: {
    status?: string;
    comment?: string;
    evidence?: string;
  }) {
    const row = await this.prisma.accreditationChecklist.findFirst({ where: { id: checklistId, companyId } });
    if (!row) throw new NotFoundException(`Accreditation checklist ${checklistId} not found`);
    const updated = await this.prisma.accreditationItem.update({
      where: { id: itemId },
      data: { status: dto.status, comment: dto.comment, evidence: dto.evidence },
    });
    return { success: true, data: updated };
  }

  async getAccreditationSummary(companyId: string) {
    const rows = await this.prisma.accreditationChecklist.findMany({
      where: { companyId },
    });
    const total = rows.length;
    const completed = rows.filter((r) => r.status === 'COMPLETED').length;
    const inProgress = rows.filter((r) => r.status === 'IN_PROGRESS').length;
    const recommended = rows.filter((r) => r.finalDecision === 'RECOMMENDED').length;
    return {
      success: true,
      data: { total, completed, inProgress, draft: total - completed - inProgress, recommended },
    };
  }
}
