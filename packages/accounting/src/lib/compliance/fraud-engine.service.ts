import { Injectable } from '@nestjs/common';

/** Risk classification band. */
export enum RiskScore {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

export interface DeclarationRiskInput {
  netAmountCents: bigint;
  vatAmountCents: bigint;
  historicalAverageMonthlyCents: bigint;
  companyAgeDays: number;
}

export interface DeclarationRiskAnalysis {
  score: RiskScore;
  /** Human-readable indicators that fired for this declaration. */
  warningIndicators: string[];
}

/**
 * Heuristic fraud-risk engine for refund declarations.
 *
 * Signals:
 *   1. Net refund materially above the tenant's historical monthly average.
 *   2. Refund requested from a young company (< 180 days).
 *   3. VAT component disproportionate to the net amount (> 30%).
 */
@Injectable()
export class FraudEngineService {
  analyzeDeclarationRisk(input: DeclarationRiskInput): DeclarationRiskAnalysis {
    const warningIndicators: string[] = [];

    const net = Number(input.netAmountCents);
    const vat = Number(input.vatAmountCents);
    const average = Number(input.historicalAverageMonthlyCents) || 1;

    // 1. Refund above 2× the historical monthly average.
    const ratio = Math.abs(net) / average;
    if (ratio >= 2) {
      warningIndicators.push(
        `REFUND_EXCEEDS_HISTORY: ${ratio.toFixed(1)}× the trailing monthly average`,
      );
    }

    // 2. Young company requesting a refund.
    if (input.companyAgeDays < 180) {
      warningIndicators.push(
        `YOUNG_COMPANY: ${input.companyAgeDays} days old at declaration`,
      );
    }

    // 3. VAT-to-net disproportion.
    if (net !== 0 && Math.abs(vat) / Math.abs(net) > 0.3) {
      warningIndicators.push('VAT_RATIO_ABNORMAL: VAT component exceeds 30% of net');
    }

    let score = RiskScore.LOW;
    if (warningIndicators.length >= 2) score = RiskScore.HIGH;
    else if (warningIndicators.length === 1) score = RiskScore.MEDIUM;

    return { score, warningIndicators };
  }
}
