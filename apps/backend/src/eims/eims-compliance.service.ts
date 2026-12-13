import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
@Injectable()
export class EimsComplianceService {
  private readonly logger = new Logger(EimsComplianceService.name);
  constructor(private readonly prisma: PrismaService) {}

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