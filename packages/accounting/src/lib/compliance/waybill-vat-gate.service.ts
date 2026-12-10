/**
 * WaybillVatGateService
 *
 * Implements the FAMS+OVDS Framework §2 logistics control:
 *   "Blocks Input VAT claims on physical goods above threshold unless linked
 *    to a verified transporter Waybill."
 *
 * Threshold: Input VAT on goods above ETB 10,000 requires a Waybill in status
 * ISSUED, IN_TRANSIT or DELIVERED with a valid documentHash.
 */
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@ovds/database';

/** Minimum goods value above which a waybill is required for input VAT. */
const WAYBILL_REQUIRED_ABOVE_ETB = 10_000;

/** Waybill statuses that satisfy the gate. */
const VERIFIED_WAYBILL_STATUSES = ['ISSUED', 'IN_TRANSIT', 'DELIVERED'];

export interface GateCheckInput {
  companyId: string;
  vatInputLedgerId: string;
  /** Net amount of the goods (ETB) */
  goodsNetAmount: number;
}

export interface GateCheckResult {
  allowed: boolean;
  reason: string;
  waybillNo: string | null;
}

@Injectable()
export class WaybillVatGateService {
  private readonly logger = new Logger(WaybillVatGateService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Check whether an input-VAT claim on physical goods is allowed.
   * Goods above WAYBILL_REQUIRED_ABOVE_ETB must have a verified waybill.
   */
  async check(input: GateCheckInput): Promise<GateCheckResult> {
    // Below threshold: always allowed.
    if (input.goodsNetAmount < WAYBILL_REQUIRED_ABOVE_ETB) {
      return { allowed: true, reason: 'Below threshold', waybillNo: null };
    }

    // Find a waybill linked to this ledger entry.
    const waybill = await (this.prisma as any).waybill?.findFirst?.({
      where: { companyId: input.companyId, vatInputLedgerId: input.vatInputLedgerId },
    });

    if (!waybill) {
      this.logger.warn(
        `WAYBILL GATE: input-VAT claim ${input.vatInputLedgerId} on goods worth ` +
          `ETB ${input.goodsNetAmount} has no linked waybill — BLOCKED`,
      );
      return {
        allowed: false,
        reason: `Goods above ETB ${WAYBILL_REQUIRED_ABOVE_ETB} require a verified ` +
                `transporter waybill before input VAT can be claimed`,
        waybillNo: null,
      };
    }

    if (!VERIFIED_WAYBILL_STATUSES.includes(waybill.status)) {
      return {
        allowed: false,
        reason: `Linked waybill ${waybill.waybillNo} is in status "${waybill.status}" — ` +
                `must be ISSUED, IN_TRANSIT or DELIVERED`,
        waybillNo: waybill.waybillNo,
      };
    }

    if (!waybill.documentHash) {
      return {
        allowed: false,
        reason: `Linked waybill ${waybill.waybillNo} has no integrity documentHash`,
        waybillNo: waybill.waybillNo,
      };
    }

    return { allowed: true, reason: 'Verified waybill linked', waybillNo: waybill.waybillNo };
  }
}
