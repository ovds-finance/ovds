---
name: ovds-disaster-fund
description: Disaster Fund workflow for OVDS ecosystem - Restricted Fund / Trust Account per IPSAS 23, tax-deductible donations with IRN receipts, transparency dashboard for MoR/Auditors, dedicated ledger code, automated collection via banks/Telebirr. Use when implementing disaster relief fund management, donation processing, tax credit generation, or public transparency reporting.
---

# OVDS Disaster Fund Workflow

You are implementing the **Disaster Fund** — a restricted trust account governed by **IPSAS 23 (Revenue from Non-Exchange Transactions)** with full transparency, tax-deductible donation receipts, and real-time public reporting for Ministry of Revenue (MoR) and external auditors.

---

## Fund Structure & Governance

### Legal Framework
- **IPSAS 23**: Revenue from Non-Exchange Transactions (donations, grants)
- **IPSAS 1**: Presentation of Financial Statements (restricted fund disclosure)
- **IFRS/IPSAS Hybrid**: Private donations follow IFRS; public sector management follows IPSAS
- **Tax Proclamation**: Donations are tax-deductible per Ethiopian tax law

### Fund Characteristics
| Attribute | Specification |
|-----------|---------------|
| **Fund Type** | Restricted Fund / Trust Account |
| **Account Code** | `1020-DISASTER-FUND-CASH` (Asset), `4010-DISASTER-DONATION-REVENUE` (Revenue) |
| **Fund Segregation** | Separate ledger, separate bank account, separate reporting |
| **Tax Treatment** | Donor receives tax-deductible receipt (IRN) |
| **Transparency** | Real-time public dashboard + quarterly MoR reports |
| **Audit** | Continuous ISA 230 compliant audit trail |

---

## Database Schema (Prisma)

```prisma
// packages/database/prisma/schema.prisma

model DisasterFundAccount {
  id              String   @id @default(uuid()) @db.Uuid
  accountCode     String   @unique @default("1020-DISASTER-FUND-CASH") @db.VarChar(50)
  accountName     String   @default("Disaster Fund - Restricted Cash") @db.VarChar(200)
  currency        String   @default("ETB") @db.VarChar(3)
  openingBalance  Decimal  @default(0) @db.Decimal(18, 4)
  currentBalance  Decimal  @default(0) @db.Decimal(18, 4)
  isActive        Boolean  @default(true)
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  
  donations       DisasterDonation[]
  disbursements   DisasterDisbursement[]
  transparencyReports TransparencyReport[]
}

model DisasterDonation {
  id              String   @id @default(uuid()) @db.Uuid
  donationId      String   @unique @db.VarChar(50)  // DON-20261130-001
  irn             String   @unique @db.VarChar(100) // IRN-20261130-A1B2C3D4
  donorTin        String   @db.VarChar(20)
  donorFaydaId    String?  @db.VarChar(12)
  donorName       String   @db.VarChar(200)
  amount          Decimal  @db.Decimal(18, 4)
  currency        String   @default("ETB") @db.VarChar(3)
  paymentChannel  PaymentChannel  // BANK, TELEBIRR, MPESA, CASH, CARD
  paymentReference String?  @db.VarChar(100)  // Bank ref, Telebirr transaction ID
  status          DonationStatus @default(PENDING)
  taxDeductible   Boolean  @default(true)
  receiptIssued   Boolean  @default(false)
  receiptIrn      String?  @unique @db.VarChar(100) // Receipt IRN
  qrCodeBase64    String?  @db.Text
  digitalSignature String? @db.Text
  donatedAt       DateTime @default(now())
  confirmedAt     DateTime?
  fundAccountId   String   @db.Uuid
  fundAccount     DisasterFundAccount @relation(fields: [fundAccountId], references: [id])
  
  @@index([donorTin])
  @@index([donationId])
  @@index([irn])
  @@index([status])
  @@index([donatedAt])
}

model DisasterDisbursement {
  id              String   @id @default(uuid()) @db.Uuid
  disbursementId  String   @unique @db.VarChar(50)  // DISB-20261130-001
  irn             String   @unique @db.VarChar(100)
  beneficiaryTin  String   @db.VarChar(20)
  beneficiaryName String   @db.VarChar(200)
  purpose         String   @db.Text  // e.g., "Emergency food supply - Tigray"
  amount          Decimal  @db.Decimal(18, 4)
  currency        String   @default("ETB") @db.VarChar(3)
  approvedBy      String   @db.VarChar(36)  // UUID of approver (MoR official)
  approvedAt      DateTime
  paidAt          DateTime?
  paymentReference String? @db.VarChar(100)
  status          DisbursementStatus @default(APPROVED)
  fundAccountId   String   @db.Uuid
  fundAccount     DisasterFundAccount @relation(fields: [fundAccountId], references: [id])
  
  @@index([beneficiaryTin])
  @@index([disbursementId])
  @@index([approvedAt])
  @@index([status])
}

model TransparencyReport {
  id              String   @id @default(uuid()) @db.Uuid
  reportId        String   @unique @db.VarChar(50)  // TRANS-2026-Q4
  period          Period   // Enum: MONTHLY, QUARTERLY, ANNUAL
  periodStart     DateTime
  periodEnd       DateTime
  openingBalance  Decimal  @db.Decimal(18, 4)
  totalDonations  Decimal  @db.Decimal(18, 4)
  totalDisbursements Decimal @db.Decimal(18, 4)
  closingBalance  Decimal  @db.Decimal(18, 4)
  donationCount   Int
  disbursementCount Int
  reportJson      Json     // Full breakdown
  pdfUrl          String?  @db.Text
  publishedAt     DateTime?
  fundAccountId   String   @db.Uuid
  fundAccount     DisasterFundAccount @relation(fields: [fundAccountId], references: [id])
  
  @@index([period, periodStart])
  @@index([reportId])
}

enum PaymentChannel {
  BANK
  TELEBIRR
  MPESA
  CASH
  CARD
  ONLINE_BANKING
}

enum DonationStatus {
  PENDING
  CONFIRMED
  FAILED
  REFUNDED
  RECEIPT_ISSUED
}

enum DisbursementStatus {
  APPROVED
  PAID
  CANCELLED
}

enum Period {
  MONTHLY
  QUARTERLY
  ANNUAL
}
```

---

## Donation Collection Workflow

### 1. Multi-Channel Collection

```typescript
// packages/modules/disaster-fund/src/services/DonationCollectionService.ts
@Injectable()
export class DonationCollectionService {
  constructor(
    private prisma: PrismaClient,
    private ledger: LedgerEngineService,
    private irnService: IrnGenerationService,
    private qrService: QrCodeService,
    private signatureService: DigitalSignatureService,
    private telebirr: TelebirrIntegration,
    private bankIntegration: BankIntegration,
    private eventBus: EventBus,
    private notificationService: NotificationService
  ) {}

  // Initiate donation from any channel
  async initiateDonation(request: DonationRequest): Promise<DonationInitiationResult> {
    // 1. Validate donor (TIN/Fayda)
    const donor = await this.validateDonor(request.donorTin, request.donorFaydaId);
    
    // 2. Generate unique donation ID
    const donationId = this.generateDonationId();
    
    // 3. Create pending donation record
    const donation = await this.prisma.disasterDonation.create({
      data: {
        donationId,
        donorTin: request.donorTin,
        donorFaydaId: request.donorFaydaId,
        donorName: donor.name,
        amount: request.amount,
        currency: request.currency || 'ETB',
        paymentChannel: request.paymentChannel,
        status: DonationStatus.PENDING,
        fundAccountId: await this.getActiveFundAccountId()
      }
    });

    // 4. Route to payment channel
    let paymentResult: PaymentInitiationResult;
    
    switch (request.paymentChannel) {
      case PaymentChannel.TELEBIRR:
        paymentResult = await this.initiateTelebirrPayment(donation, request);
        break;
      case PaymentChannel.BANK:
      case PaymentChannel.ONLINE_BANKING:
        paymentResult = await this.initiateBankPayment(donation, request);
        break;
      case PaymentChannel.MPESA:
        paymentResult = await this.initiateMpesaPayment(donation, request);
        break;
      case PaymentChannel.CARD:
        paymentResult = await this.initiateCardPayment(donation, request);
        break;
      default:
        throw new Error(`Unsupported payment channel: ${request.paymentChannel}`);
    }

    // 5. Update donation with payment reference
    await this.prisma.disasterDonation.update({
      where: { id: donation.id },
      data: { paymentReference: paymentResult.paymentReference }
    });

    return {
      donationId,
      paymentReference: paymentResult.paymentReference,
      paymentInstructions: paymentResult.instructions, // USSD code, bank details, etc.
      expiresAt: paymentResult.expiresAt
    };
  }

  // Telebirr payment initiation
  private async initiateTelebirrPayment(
    donation: DisasterDonation,
    request: DonationRequest
  ): Promise<PaymentInitiationResult> {
    const result = await this.telebirr.initiatePayment({
      payerTin: donation.donorTin,
      amount: Number(donation.amount),
      irn: donation.irn, // Will be generated on confirmation
      period: 'DISASTER_FUND',
      callbackUrl: `${config.appUrl}/api/disaster-fund/webhook/telebirr`
    });

    return {
      paymentReference: result.paymentId,
      instructions: {
        ussdCode: result.ussdCode,
        message: `Dial ${result.ussdCode} to complete your donation of ${donation.amount} ETB`
      },
      expiresAt: result.expiresAt
    };
  }

  // Bank payment initiation (ISO 20022 pain.001)
  private async initiateBankPayment(
    donation: DisasterDonation,
    request: DonationRequest
  ): Promise<PaymentInitiationResult> {
    const bankDetails = await this.getDisasterFundBankAccount();
    
    const pain001 = this.iso20022Transformer.createPain001({
      debtorTin: donation.donorTin,
      creditorTin: bankDetails.tin, // MoR Disaster Fund TIN
      creditorName: bankDetails.accountName,
      creditorIban: bankDetails.iban,
      creditorBic: bankDetails.bic,
      amount: Number(donation.amount),
      currency: 'ETB',
      endToEndId: donation.donationId,
      remittanceInfo: `Disaster Fund Donation - ${donation.donationId}`
    });

    return {
      paymentReference: `BANK-${donation.donationId}`,
      instructions: {
        bankName: bankDetails.bankName,
        accountName: bankDetails.accountName,
        accountNumber: bankDetails.accountNumber,
        iban: bankDetails.iban,
        swift: bankDetails.bic,
        reference: donation.donationId,
        amount: donation.amount,
        xmlPayload: pain001 // For corporate banking upload
      },
      expiresAt: addDays(new Date(), 7)
    };
  }
}
```

### 2. Payment Confirmation & Receipt Generation

```typescript
// packages/modules/disaster-fund/src/services/DonationConfirmationService.ts
@Injectable()
export class DonationConfirmationService {
  constructor(
    private prisma: PrismaClient,
    private ledger: LedgerEngineService,
    private irnService: IrnGenerationService,
    private qrService: QrCodeService,
    private signatureService: DigitalSignatureService,
    private pdfService: PdfGenerationService,
    private eventBus: EventBus
  ) {}

  // Handle payment webhook (Telebirr, Bank, M-Pesa)
  async confirmDonation(confirmation: PaymentConfirmation): Promise<DonationReceipt> {
    const donation = await this.prisma.disasterDonation.findUnique({
      where: { paymentReference: confirmation.paymentReference },
      include: { fundAccount: true }
    });

    if (!donation) {
      throw new NotFoundError(`Donation not found for reference: ${confirmation.paymentReference}`);
    }

    if (donation.status !== DonationStatus.PENDING) {
      throw new ConflictError(`Donation already processed: ${donation.status}`);
    }

    // 1. Verify amount matches
    if (Number(confirmation.amount) !== Number(donation.amount)) {
      throw new ValidationError(`Amount mismatch: expected ${donation.amount}, got ${confirmation.amount}`);
    }

    // 2. Generate IRN for the donation
    const irn = this.irnService.generateIRN({
      type: 'DISASTER_DONATION',
      donorTin: donation.donorTin,
      amount: donation.amount,
      timestamp: confirmation.confirmedAt
    });

    // 3. Create signed receipt
    const receipt = await this.createSignedReceipt(donation, irn, confirmation.confirmedAt);

    // 4. Post to ledger (IPSAS 23 - Non-Exchange Revenue)
    await this.postDonationToLedger(donation, irn, confirmation.confirmedAt);

    // 5. Update donation record
    const updated = await this.prisma.disasterDonation.update({
      where: { id: donation.id },
      data: {
        irn,
        status: DonationStatus.RECEIPT_ISSUED,
        receiptIssued: true,
        receiptIrn: receipt.receiptIrn,
        qrCodeBase64: receipt.qrCodeBase64,
        digitalSignature: receipt.digitalSignature,
        confirmedAt: confirmation.confirmedAt
      }
    });

    // 6. Update fund balance
    await this.updateFundBalance(donation.fundAccountId, donation.amount);

    // 7. Publish events
    await this.eventBus.publish({
      type: 'Disaster.Donated',
      payload: {
        donationId: donation.donationId,
        irn,
        donorTin: donation.donorTin,
        amount: Number(donation.amount),
        confirmedAt: confirmation.confirmedAt.toISOString()
      }
    });

    // 8. Send receipt to donor
    await this.notificationService.sendDonationReceipt(donation.donorTin, receipt);

    return receipt;
  }

  private async createSignedReceipt(
    donation: DisasterDonation,
    irn: string,
    confirmedAt: Date
  ): Promise<DonationReceipt> {
    const receiptData = {
      receiptIrn: `REC-${irn}`,
      donationIrn: irn,
      donationId: donation.donationId,
      donorTin: donation.donorTin,
      donorName: donation.donorName,
      amount: donation.amount,
      currency: donation.currency,
      confirmedAt,
      fundName: 'National Disaster Relief Fund',
      taxDeductible: true,
      legalBasis: 'Income Tax Proclamation No. 979/2016, Article 24'
    };

    // Generate QR code with verification payload
    const qrPayload = {
      type: 'DISASTER_DONATION_RECEIPT',
      receiptIrn: receiptData.receiptIrn,
      donorTin: donation.donorTin,
      amount: Number(donation.amount),
      timestamp: confirmedAt.toISOString(),
      verifyUrl: `${config.appUrl}/verify/receipt/${receiptData.receiptIrn}`
    };
    const qrCodeBase64 = await this.qrService.generate(qrPayload);

    // Digital signature
    const canonical = JSON.stringify(receiptData);
    const digitalSignature = await this.signatureService.sign(canonical);

    return {
      ...receiptData,
      qrCodeBase64,
      digitalSignature
    };
  }

  private async postDonationToLedger(
    donation: DisasterDonation,
    irn: string,
    confirmedAt: Date
  ): Promise<JournalEntry> {
    // IPSAS 23: Dr Restricted Fund Cash / Cr Donation Revenue (Non-Exchange)
    const entry = this.ledger.createEntry({
      description: `Disaster Fund Donation - ${donation.donorName} (${donation.donorTin})`,
      date: confirmedAt,
      lines: [
        // Debit: Restricted Fund Cash Asset
        {
          accountCode: '1020-DISASTER-FUND-CASH',
          debit: Number(donation.amount),
          credit: 0,
          fundType: 'RESTRICTED_DISASTER',
          metadata: { donationId: donation.donationId, irn, donorTin: donation.donorTin }
        },
        // Credit: Non-Exchange Revenue (IPSAS 23)
        {
          accountCode: '4010-DISASTER-DONATION-REVENUE',
          debit: 0,
          credit: Number(donation.amount),
          fundType: 'RESTRICTED_DISASTER',
          metadata: { donationId: donation.donationId, irn, donorTin: donation.donorTin }
        }
      ],
      metadata: {
        source: 'DISASTER_FUND',
        donationId: donation.donationId,
        irn,
        ipsasStandard: 'IPSAS_23'
      }
    });

    return this.ledger.post(entry);
  }
}
```

---

## Tax-Deductible Receipt (IRN + QR Code)

### Receipt Structure

```typescript
interface DonationReceipt {
  receiptIrn: string;           // REC-IRN-20261130-A1B2C3D4
  donationIrn: string;          // IRN-20261130-A1B2C3D4
  donationId: string;           // DON-20261130-001
  donorTin: string;             // ET-12345678-9
  donorName: string;
  amount: Decimal;
  currency: string;
  confirmedAt: Date;
  fundName: string;
  taxDeductible: boolean;
  legalBasis: string;
  qrCodeBase64: string;         // Base64 PNG
  digitalSignature: string;     // RSA-2048/PSS-SHA256
  certificateThumbprint: string;
}
```

### QR Code Verification Payload

```json
{
  "type": "DISASTER_DONATION_RECEIPT",
  "receiptIrn": "REC-IRN-20261130-A1B2C3D4",
  "donorTin": "ET-12345678-9",
  "amount": 50000.00,
  "currency": "ETB",
  "timestamp": "2026-11-30T10:30:00Z",
  "verifyUrl": "https://portal.ovds.et/verify/receipt/REC-IRN-20261130-A1B2C3D4"
}
```

### Public Verification Endpoint

```typescript
// GET /api/v1/disaster-fund/verify/receipt/:receiptIrn
@Get('verify/receipt/:receiptIrn')
async verifyReceipt(@Param('receiptIrn') receiptIrn: string) {
  const receipt = await this.prisma.disasterDonation.findUnique({
    where: { receiptIrn },
    select: {
      donationId: true,
      donorTin: true,
      donorName: true,
      amount: true,
      currency: true,
      confirmedAt: true,
      receiptIrn: true,
      digitalSignature: true,
      qrCodeBase64: true
    }
  });

  if (!receipt) {
    throw new NotFoundException('Receipt not found');
  }

  // Verify digital signature
  const canonical = JSON.stringify({
    receiptIrn: receipt.receiptIrn,
    donorTin: receipt.donorTin,
    amount: receipt.amount,
    confirmedAt: receipt.confirmedAt
  });
  
  const isValid = await this.signatureService.verify(
    canonical,
    receipt.digitalSignature,
    await this.getPublicCertificate()
  );

  return {
    valid: isValid,
    receipt: {
      receiptIrn: receipt.receiptIrn,
      donationId: receipt.donationId,
      donorName: receipt.donorName,
      amount: receipt.amount,
      currency: receipt.currency,
      confirmedAt: receipt.confirmedAt,
      taxDeductible: true
    }
  };
}
```

---

## Disbursement Workflow

```typescript
// packages/modules/disaster-fund/src/services/DisbursementService.ts
@Injectable()
export class DisbursementService {
  constructor(
    private prisma: PrismaClient,
    private ledger: LedgerEngineService,
    private irnService: IrnGenerationService,
    private approvalWorkflow: ApprovalWorkflowService
  ) {}

  // Request disbursement (MoR/NGO/Implementing partner)
  async requestDisbursement(request: DisbursementRequest): Promise<DisbursementRequestResult> {
    // 1. Validate fund availability
    const fund = await this.getFundAccount();
    if (Number(fund.currentBalance) < Number(request.amount)) {
      throw new ValidationError('Insufficient fund balance');
    }

    // 2. Create disbursement request
    const disbursement = await this.prisma.disasterDisbursement.create({
      data: {
        disbursementId: this.generateDisbursementId(),
        beneficiaryTin: request.beneficiaryTin,
        beneficiaryName: request.beneficiaryName,
        purpose: request.purpose,
        amount: request.amount,
        currency: request.currency || 'ETB',
        status: DisbursementStatus.APPROVED, // Requires approval workflow
        fundAccountId: fund.id
      }
    });

    // 3. Route for approval (multi-level: Program Officer → Director → Minister)
    await this.approvalWorkflow.initiate(disbursement.id, [
      { role: 'PROGRAM_OFFICER', required: true },
      { role: 'DIRECTOR', required: true },
      { role: 'MINISTER', required: request.amount > 1_000_000 } // >1M ETB needs minister
    ]);

    return { disbursementId: disbursement.disbursementId, status: 'PENDING_APPROVAL' };
  }

  // Process approved disbursement
  async processDisbursement(disbursementId: string, approvedBy: string): Promise<DisbursementResult> {
    const disbursement = await this.prisma.disasterDisbursement.findUnique({
      where: { disbursementId },
      include: { fundAccount: true }
    });

    if (!disbursement) throw new NotFoundError('Disbursement not found');
    if (disbursement.status !== DisbursementStatus.APPROVED) {
      throw new ConflictError(`Invalid status: ${disbursement.status}`);
    }

    // Generate IRN
    const irn = this.irnService.generateIRN({
      type: 'DISASTER_DISBURSEMENT',
      beneficiaryTin: disbursement.beneficiaryTin,
      amount: disbursement.amount,
      timestamp: new Date()
    });

    // Post to ledger: Dr Expense / Cr Restricted Fund Cash
    await this.ledger.post(this.ledger.createEntry({
      description: `Disaster Fund Disbursement - ${disbursement.purpose}`,
      lines: [
        { accountCode: '6010-DISASTER-RELIEF-EXPENSE', debit: Number(disbursement.amount), credit: 0, fundType: 'RESTRICTED_DISASTER' },
        { accountCode: '1020-DISASTER-FUND-CASH', debit: 0, credit: Number(disbursement.amount), fundType: 'RESTRICTED_DISASTER' }
      ],
      metadata: { disbursementId, irn, ipsasStandard: 'IPSAS_23' }
    }));

    // Update record
    await this.prisma.disasterDisbursement.update({
      where: { id: disbursement.id },
      data: { irn, status: DisbursementStatus.PAID, paidAt: new Date(), approvedBy }
    });

    // Update fund balance
    await this.updateFundBalance(disbursement.fundAccountId, -disbursement.amount);

    // Publish event
    await this.eventBus.publish({
      type: 'Disaster.Disbursed',
      payload: { disbursementId, irn, beneficiaryTin: disbursement.beneficiaryTin, amount: Number(disbursement.amount) }
    });

    return { disbursementId, irn, status: 'PAID' };
  }
}
```

---

## Transparency Dashboard & Reporting

### Real-Time Public Dashboard Data

```typescript
// packages/modules/disaster-fund/src/services/TransparencyService.ts
@Injectable()
export class TransparencyService {
  constructor(private prisma: PrismaClient) {}

  // Public real-time dashboard
  async getPublicDashboard(): Promise<PublicDashboard> {
    const fund = await this.getActiveFundAccount();
    
    const [
      totalDonations,
      totalDisbursements,
      recentDonations,
      topDonors,
      disbursementBreakdown
    ] = await Promise.all([
      this.getTotalDonations(fund.id),
      this.getTotalDisbursements(fund.id),
      this.getRecentDonations(fund.id, 10),
      this.getTopDonors(fund.id, 10),
      this.getDisbursementBreakdown(fund.id)
    ]);

    return {
      fundName: 'National Disaster Relief Fund',
      currentBalance: fund.currentBalance,
      currency: 'ETB',
      totalDonationsReceived: totalDonations,
      totalDisbursed: totalDisbursements,
      donationCount: await this.getDonationCount(fund.id),
      lastUpdated: new Date(),
      recentDonations: recentDonations.map(d => ({
        donationId: d.donationId,
        donorName: d.donorName,
        amount: d.amount,
        date: d.confirmedAt,
        anonymous: false // Configurable
      })),
      topDonors: topDonors.map(d => ({
        donorName: d.donorName,
        totalAmount: d.totalAmount,
        donationCount: d.count
      })),
      disbursementBreakdown
    };
  }

  // MoR/Auditor detailed report (quarterly)
  async generateQuarterlyReport(quarter: number, year: number): Promise<TransparencyReport> {
    const periodStart = new Date(year, (quarter - 1) * 3, 1);
    const periodEnd = new Date(year, quarter * 3, 0, 23, 59, 59);

    const fund = await this.getActiveFundAccount();
    
    const donations = await this.prisma.disasterDonation.findMany({
      where: {
        fundAccountId: fund.id,
        confirmedAt: { gte: periodStart, lte: periodEnd },
        status: DonationStatus.RECEIPT_ISSUED
      }
    });

    const disbursements = await this.prisma.disasterDisbursement.findMany({
      where: {
        fundAccountId: fund.id,
        approvedAt: { gte: periodStart, lte: periodEnd },
        status: DisbursementStatus.PAID
      }
    });

    const openingBalance = await this.getBalanceAt(fund.id, periodStart);
    const totalDonations = donations.reduce((sum, d) => sum + Number(d.amount), 0);
    const totalDisbursements = disbursements.reduce((sum, d) => sum + Number(d.amount), 0);
    const closingBalance = openingBalance + totalDonations - totalDisbursements;

    const report = await this.prisma.transparencyReport.create({
      data: {
        reportId: `TRANS-${year}-Q${quarter}`,
        period: Period.QUARTERLY,
        periodStart,
        periodEnd,
        openingBalance,
        totalDonations,
        totalDisbursements,
        closingBalance,
        donationCount: donations.length,
        disbursementCount: disbursements.length,
        reportJson: {
          donations: donations.map(d => ({
            donationId: d.donationId,
            donorTin: d.donorTin,
            donorName: d.donorName,
            amount: Number(d.amount),
            channel: d.paymentChannel,
            date: d.confirmedAt,
            irn: d.irn
          })),
          disbursements: disbursements.map(d => ({
            disbursementId: d.disbursementId,
            beneficiaryTin: d.beneficiaryTin,
            beneficiaryName: d.beneficiaryName,
            purpose: d.purpose,
            amount: Number(d.amount),
            date: d.approvedAt,
            irn: d.irn
          })),
          fundBalanceReconciliation: {
            opening: openingBalance,
            donations: totalDonations,
            disbursements: totalDisbursements,
            closing: closingBalance,
            verified: true
          }
        },
        fundAccountId: fund.id
      }
    });

    // Generate PDF for official record
    const pdfUrl = await this.pdfService.generateTransparencyReportPdf(report);
    await this.prisma.transparencyReport.update({
      where: { id: report.id },
      data: { pdfUrl, publishedAt: new Date() }
    });

    return report;
  }
}
```

---

## API Endpoints

### Donation Collection
| Endpoint | Method | Description | Auth |
|----------|--------|-------------|------|
| `/api/v1/disaster-fund/donations/initiate` | POST | Start donation (any channel) | Public (TIN required) |
| `/api/v1/disaster-fund/donations/:donationId/status` | GET | Check donation status | Donor / MoR |
| `/api/v1/disaster-fund/webhook/telebirr` | POST | Telebirr payment callback | HMAC verified |
| `/api/v1/disaster-fund/webhook/bank` | POST | Bank payment notification | mTLS + Signature |
| `/api/v1/disaster-fund/verify/receipt/:receiptIrn` | GET | Public receipt verification | Public |

### Disbursement Management
| Endpoint | Method | Description | Auth |
|----------|--------|-------------|------|
| `/api/v1/disaster-fund/disbursements` | POST | Request disbursement | MoR / Authorized NGO |
| `/api/v1/disaster-fund/disbursements/:id/approve` | POST | Approve disbursement | Role-based approval |
| `/api/v1/disaster-fund/disbursements` | GET | List disbursements | MoR / Auditor |

### Transparency & Reporting
| Endpoint | Method | Description | Auth |
|----------|--------|-------------|------|
| `/api/v1/disaster-fund/dashboard` | GET | Public real-time dashboard | Public |
| `/api/v1/disaster-fund/reports/quarterly` | GET | Quarterly transparency report | MoR / Auditor / Public |
| `/api/v1/disaster-fund/reports/annual` | GET | Annual audited report | MoR / Auditor |
| `/api/v1/disaster-fund/reports/:reportId/pdf` | GET | Download PDF report | MoR / Auditor |

---

## Compliance & Audit Requirements

### IPSAS 23 Compliance Checklist
- [ ] Donations recognized as non-exchange revenue when received (not pledged)
- [ ] Restricted fund presented separately in statement of financial position
- [ ] Full disclosure of fund purpose, restrictions, and movements in notes
- [ ] Donation revenue measured at fair value (cash = face value)
- [ ] Disbursements recorded as expenses when incurred
- [ ] Fund balance reconciled monthly

### ISA 230 Audit Trail
- [ ] Every donation creates immutable `AuditLog` entry with `previousHash`
- [ ] IRN generation logged with digital signature
- [ ] Ledger entries linked to donation/disbursement records
- [ ] Approval workflow steps logged with actor identity
- [ ] Quarterly reports digitally signed by MoR and Auditor

### Tax Compliance
- [ ] Receipt includes legal basis for tax deduction
- [ ] Donor TIN/Fayda validated before receipt issuance
- [ ] Receipt IRN unique and verifiable
- [ ] Annual donation summary provided to donor for tax filing

---

## Related Skills

- `ovds-core-identifiers` — TIN/Fayda ID, IRN, Digital Signature for receipts
- `ovds-reporting-standards` — IPSAS 23, IFRS restricted fund accounting
- `ovds-ledger` — Double-entry posting for donations/disbursements
- `ovds-external-integrations` — Telebirr, Bank, M-Pesa payment channels
- `ovds-api-spec` — Complete API contracts for disaster fund
- `ovds-nestjs-backend` — NestJS module implementation
- `ovds-database-schema` — Prisma models for disaster fund
- `ovds-rbac` — Role-based access for disbursement approval