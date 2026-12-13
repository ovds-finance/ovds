import { Injectable } from '@nestjs/common';
import { VatService } from './vat.service.js';

/** DI token for the VatRepository binding. */
export const VAT_REPOSITORY = 'VAT_REPOSITORY';

export interface SubmitVatDeclarationCommand {
  type: 'SubmitVatDeclaration';
  payload: Parameters<VatService['processAndPersistDeclaration']>[0] & {
    userId?: string;
  };
}

/**
 * CQRS command handler — submits a VAT declaration through the domain
 * service. Registered with the CommandBus via the @CommandHandler
 * metadata (see core/cqrs decorators) or used directly as a provider.
 */
@Injectable()
export class SubmitVatDeclarationHandler {
  readonly commandType = 'SubmitVatDeclaration';

  constructor(private readonly vatService: VatService) {}

  async execute(command: SubmitVatDeclarationCommand) {
    const { userId, ...dto } = command.payload;
    const declaration = await this.vatService.processAndPersistDeclaration(dto as never);
    return { declaration, submittedBy: userId };
  }
}

export interface GetVatSummaryQuery {
  type: 'GetVatSummary';
  payload: {
    companyId: string;
    taxPeriod: string;
  };
}

export interface VatSummaryResult {
  outputVat: number;
  inputVat: number;
  netVatPayable: number;
  declarationCount: number;
}

/**
 * CQRS query handler — aggregates the VAT period summary from the
 * declarations recorded for a company + period.
 */
@Injectable()
export class GetVatSummaryHandler {
  readonly queryType = 'GetVatSummary';

  constructor(private readonly vatService: VatService) {}

  async execute(query: GetVatSummaryQuery): Promise<VatSummaryResult> {
    const declarations = await this.vatService.getDeclarationsByPeriod(
      query.payload.companyId,
      query.payload.taxPeriod,
    );

    const outputVat = declarations.reduce((s, d) => s + (d.totalSalesCents || 0), 0) / 100;
    const inputVat = declarations.reduce((s, d) => s + (d.totalPurchaseCents || 0), 0) / 100;

    return {
      outputVat,
      inputVat,
      netVatPayable: Math.max(0, outputVat - inputVat),
      declarationCount: declarations.length,
    };
  }
}
