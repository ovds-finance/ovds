/**
 * @ovds/tax-engine/tot — Turnover Tax Calculation Engine
 *
 * Pure functions for TOT computation per Proc. 1395/2025.
 * No side effects, no I/O, fully testable.
 */

import { Decimal } from 'decimal.js';
import type { TotResult, TotType, TotInput, SingleTotInput, SingleTotResult } from '../types';
import { TOT_GOODS_RATE, TOT_CONSTRUCTION_RATE, TOT_SERVICES_RATE } from '../constants';

/**
 * Calculate TOT for a filing period
 */
export function calculateTot(input: TotInput): TotResult {
  const goods = new Decimal(input.goodsAmount ?? 0);
  const services = new Decimal(input.servicesAmount ?? 0);
  const construction = new Decimal(input.constructionAmount ?? 0);

  const totGoods = goods.times(TOT_GOODS_RATE);
  const totServices = services.times(TOT_SERVICES_RATE);
  const totConstruction = construction.times(TOT_CONSTRUCTION_RATE);

  return {
    totGoods,
    totServices,
    totConstruction,
    totalTot: totGoods.plus(totServices).plus(totConstruction),
  };
}

/**
 * Calculate TOT for a single transaction
 */
export function calculateSingleTot(input: SingleTotInput): SingleTotResult {
  if (input.isVatRegistered) {
    return { totAmount: new Decimal(0), rate: new Decimal(0), applicable: false };
  }

  let rate: Decimal;
  switch (input.type) {
    case 'GOODS':
      rate = new Decimal(TOT_GOODS_RATE);
      break;
    case 'CONSTRUCTION_GRAIN_FARM':
      rate = new Decimal(TOT_CONSTRUCTION_RATE);
      break;
    case 'SERVICES':
    case 'IMPORT':
    default:
      rate = new Decimal(TOT_SERVICES_RATE);
      break;
  }

  const amount = new Decimal(input.amount);
  return {
    totAmount: amount.times(rate),
    rate,
    applicable: true,
  };
}

export type { TotInput, TotResult, TotType, SingleTotInput, SingleTotResult } from '../types';