/**
 * @ovds/tax-engine — Basic Smoke Tests
 */

import { describe, it, expect } from 'vitest';
import { Decimal } from 'decimal.js';
import {
  VAT_RATE,
  BIT_MAX_RATE,
  MAT_RATE,
  TOT_GOODS_RATE,
  WHT_SERVICE_RATE,
  ETH_TAX,
} from './constants';
import {
  calculateNetVat,
  calculateVat,
  calculateVatFromGross,
} from './vat';
import { calculateWht } from './wht';
import { calculateCorporateBit, calculateIndividualBit } from './bit';
import { calculateTot } from './tot';
import { calculateDrrf } from './drrf';
import { calculateExcise } from './excise';
import { calculateStampDuty } from './stamp-duty';
import { calculateImportSurtax } from './import';
import { calculatePenalties } from './penalties';
import { calculateInterest } from './interest';

describe('constants', () => {
  it('exports all ETH_TAX constants', () => {
    expect(ETH_TAX.VAT_RATE).toBe(0.15);
    expect(ETH_TAX.BIT_MAX_RATE).toBe(0.30);
    expect(ETH_TAX.MAT_RATE).toBe(0.025);
    expect(ETH_TAX.TOT_GOODS_RATE).toBe(0.02);
    expect(ETH_TAX.WHT_SERVICE_RATE).toBe(0.03);
  });
});

describe('VAT', () => {
  it('calculates net VAT payable', () => {
    const result = calculateNetVat(15000, 5000);
    expect(result.outputVat.toString()).toBe('15000');
    expect(result.inputVat.toString()).toBe('5000');
    expect(result.netVatPayable.toString()).toBe('10000');
  });

  it('calculates VAT from net amount', () => {
    const result = calculateVat(100000, 0.15);
    expect(result.vatAmount.toString()).toBe('15000');
    expect(result.grossAmount.toString()).toBe('115000');
    expect(result.netAmount.toString()).toBe('100000');
  });

  it('calculates VAT from gross amount', () => {
    const result = calculateVatFromGross(115000, 0.15);
    expect(result.vatAmount.toString()).toBe('15000');
    expect(result.netAmount.toString()).toBe('100000');
  });
});

describe('WHT', () => {
  it('calculates WHT on services above threshold', () => {
    const result = calculateWht({ grossAmount: 10000, category: 'SERVICES' });
    expect(result.whtRate.toString()).toBe('0.03');
    expect(result.whtAmount.toString()).toBe('300');
    expect(result.netPayable.toString()).toBe('9700');
  });

  it('returns zero WHT below threshold', () => {
    const result = calculateWht({ grossAmount: 100, category: 'SERVICES' });
    expect(result.whtAmount.toString()).toBe('0');
    expect(result.netPayable.toString()).toBe('100');
  });

  it('applies 30% for government contracts', () => {
    const result = calculateWht({ grossAmount: 100000, category: 'GOVERNMENT' });
    expect(result.whtRate.toString()).toBe('0.3');
    expect(result.whtAmount.toString()).toBe('30000');
  });

  it('applies 15% for non-resident services', () => {
    const result = calculateWht({ grossAmount: 10000, category: 'SERVICES', isNonResident: true });
    expect(result.whtRate.toString()).toBe('0.15');
    expect(result.whtAmount.toString()).toBe('1500');
  });
});

describe('BIT', () => {
  it('calculates corporate BIT with MAT', () => {
    const result = calculateCorporateBit({ taxableProfit: 100000, annualRevenue: 500000 });
    expect(result.regularTax.toString()).toBe('30000');
    expect(result.matTax.toString()).toBe('12500');
    expect(result.taxPayable.toString()).toBe('30000');
    expect(result.matApplies).toBe(false);
  });

  it('applies MAT when higher than regular tax', () => {
    const result = calculateCorporateBit({ taxableProfit: 10000, annualRevenue: 500000 });
    expect(result.regularTax.toString()).toBe('3000');
    expect(result.matTax.toString()).toBe('12500');
    expect(result.taxPayable.toString()).toBe('12500');
    expect(result.matApplies).toBe(true);
  });

  it('calculates individual BIT progressive', () => {
    const result = calculateIndividualBit(100000);
    // Bracket: 93,601 - 130,800 at 30% minus 11,460
    expect(result.tax.toString()).toBe('18540');
  });
});

describe('TOT', () => {
  it('calculates TOT breakdown', () => {
    const result = calculateTot({ goodsAmount: 100000, servicesAmount: 50000 });
    expect(result.totGoods.toString()).toBe('2000');
    expect(result.totServices.toString()).toBe('5000');
    expect(result.totalTot.toString()).toBe('7000');
  });
});

describe('DRRF', () => {
  it('calculates DRRF levy', () => {
    const result = calculateDrrf({ amount: 100000, category: 'LOAN_VALUE' });
    expect(result.rate.toString()).toBe('0.01');
    expect(result.levyAmount.toString()).toBe('1000');
    expect(result.netAmount.toString()).toBe('99000');
  });
});

describe('Excise', () => {
  it('calculates excise on alcohol', () => {
    const result = calculateExcise({ amount: 100000, category: 'ALCOHOL' });
    expect(result.rate.toString()).toBe('0.15');
    expect(result.exciseAmount.toString()).toBe('15000');
  });
});

describe('Stamp Duty', () => {
  it('calculates stamp duty with minimum', () => {
    const result = calculateStampDuty({ isContract: true, contractValue: 10000 });
    // 1% of 10000 = 100, but minimum is 500
    expect(result.stampDutyAmount.toString()).toBe('500');
    expect(result.required).toBe(true);
  });

  it('returns zero for non-contracts', () => {
    const result = calculateStampDuty({ isContract: false, contractValue: 100000 });
    expect(result.required).toBe(false);
    expect(result.stampDutyAmount.toString()).toBe('0');
  });
});

describe('Import Surtax', () => {
  it('calculates import surtax on CIF + Customs + Excise', () => {
    const result = calculateImportSurtax({ cifValue: 100000, customsDuty: 10000, exciseDuty: 5000 });
    // Base = 115000, Surtax = 10% = 11500
    expect(result.importBase.toString()).toBe('115000');
    expect(result.importSurtaxAmount.toString()).toBe('11500');
  });
});

describe('Penalties', () => {
  it('calculates late filing penalty', () => {
    const result = calculatePenalties({ taxDue: 100000, daysLate: 45, hasFiledReturn: true });
    // 2 months * 5% * 100000 = 10000
    expect(result.lateFilingPenalty.toString()).toBe('10000');
  });

  it('applies minimum late filing penalty', () => {
    const result = calculatePenalties({ taxDue: 1000, daysLate: 5 });
    expect(result.lateFilingPenalty.toString()).toBe('500');
  });

  it('calculates under-declaration penalty', () => {
    const result = calculatePenalties({ taxDue: 100000, daysLate: 0, underDeclaredAmount: 50000 });
    expect(result.underDeclarationPenalty.toString()).toBe('5000');
  });

  it('calculates false return penalty', () => {
    const result = calculatePenalties({ taxDue: 100000, daysLate: 0, isFalseReturn: true });
    expect(result.falseReturnPenalty.toString()).toBe('25000');
  });
});

describe('Interest', () => {
  it('calculates late payment interest', () => {
    const result = calculateInterest({ taxDue: 100000, daysLate: 45 });
    // 2 months * 1.75% * 100000 = 3500
    expect(result.monthlyRate.toString()).toBe('0.0175');
    expect(result.months).toBe(2);
    expect(result.interestAmount.toString()).toBe('3500');
  });
});

describe('Decimal.js integration', () => {
  it('uses Decimal for exact arithmetic', () => {
    const result = calculateVat(100000.1, 0.15);
    expect(result.vatAmount.toString()).toBe('15000.015');
    expect(result.grossAmount.toString()).toBe('115000.115');
  });
});