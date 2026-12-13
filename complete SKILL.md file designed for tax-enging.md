---
name: centralized-tax-engine-architecture
description: Enforces a single-source-of-truth stateless tax-engine (library or microservice) in an Nx (React, NestJS, Prisma) monorepo, eliminates legacy inline tax math, and implements jurisdiction-specific rules (Ethiopian MoR VAT/Withholding & multi-region VAT/GST).
---

# Centralized Tax Engine Architecture & Implementation Standard

complete file designed for an Nx monorepo (React, NestJS, Prisma). It enforces a centralized, stateless tax-engine acting as the single source of truth, provides the migration protocol to strip legacy inline tax math, includes concrete boilerplate for packages/tax-engine/domain with decimal.js, sets up a dual-mode (in-process vs. microservice) NestJS adapter, and implements Ethiopian MoR rules (VAT Proclamation No. 1341/2024 & Directive No. 1142/2026).

## 1. Architectural Mandate: Single Source of Truth

All tax, VAT, GST, and withholding calculations **MUST** be centralized inside `packages/tax-engine`. Checkout, invoicing, billing, subscription, and reporting modules are strictly prohibited from implementing independent tax arithmetic.

### Deployment Dual-Mode Strategy
The engine is authored as a **pure, stateless domain core** (`packages/tax-engine/domain`) wrapped by an infrastructure-agnostic port (`TaxEnginePort`), allowing runtime switching without changing consumer code:
1. **Shared Library Mode (In-Process):** Zero network latency. Ideal for modular monoliths or early-stage deployments.
2. **Stateless Microservice Mode (HTTP / TCP / gRPC RPC):** Isolated scaling, independent regulatory rule updates, and strict audit boundaries.

### Nx Workspace Topology & Module Boundaries
```text
├── apps/
│   ├── portal/           # React (Type-only imports from @org/tax-engine/contracts)
│   ├── backend/          # NestJS (Consumes @org/tax-engine/client)
│   └── tax-engine/       # NestJS Standalone Microservice (Hosts @org/tax-engine/domain)
└── packages/
    └── tax-engine/
        ├── contracts/              # DTOs, Zod schemas, Port interfaces (scope:shared)
        ├── domain/                 # Pure TS math, decimal.js, Jurisdiction strategies (scope:domain)
        ├── client/                 # NestJS DynamicModule switching Local vs. RPC (scope:infra)
        └── data-access/            # Prisma schema & immutable TaxAuditLog repo (scope:infra)
```

#### Nx ESLint Boundary Rules (`eslint.config.mjs`)
* `scope:domain` (`packages/tax-engine/domain`) **MUST NOT** import `@nestjs/*`, `@prisma/*`, `react`, or any I/O library.
* `apps/portal` (React) **MUST NOT** import `packages/tax-engine/domain` directly—it must query the backend preview endpoint using types from `packages/tax-engine/contracts` to prevent client-side calculation drift.

---

## 2. Decommissioning & Migration Protocol ("Remove Old from Location")

When refactoring an existing Nx workspace to adopt the centralized engine, execute these steps strictly in order:

1. **Audit & Flag Legacy Math:** Search `apps/` and `packages/` for inline tax multipliers (e.g., `* 0.15`, `* 1.15`, `vatAmount`, `taxRate`, `withholding`) outside `packages/tax-engine`.
2. **Redirect Consumers to `TaxEnginePort`:** Replace all inline calculations in `checkout`, `invoicing`, `billing`, and `reporting` services with `await this.taxEngine.calculate(payload)`.
3. **Freeze & Archive Legacy Tables:** Rename legacy columns/tables in Prisma (`@map("deprecated_tax_rates")`) for one release cycle to verify parity via shadow-testing.
4. **Hard Delete Legacy Code:**
   * Delete old `tax.utils.ts`, `vat-helper.ts`, and duplicated DTOs from feature modules (`apps/backend/src/modules/billing/utils/*`, `apps/portal/src/utils/tax.ts`).
   * Add an ESLint `no-restricted-syntax` / `no-restricted-imports` rule blocking direct arithmetic on tax fields outside `packages/tax-engine/domain`.

---

## 3. Financial Precision & Rounding Invariants

* **Zero Native Floating-Point Math:** JavaScript `number` (`+`, `-`, `*`, `/`) is **strictly forbidden** for monetary amounts or tax rates. All inputs and outputs cross boundaries as decimal strings (e.g., `"1500.00"`).
* **Precision Standard:** Configure `decimal.js` with `precision: 28` and `rounding: Decimal.ROUND_HALF_UP`.
* **Line-by-Line vs. Invoice-Level Rounding:** Calculate tax per line item at full internal precision (6 decimal places), sum the unrounded tax lines, and round to 2 decimal places (`0.01`) at the document summary level unless overridden by jurisdiction rules.

---

## 4. `packages/tax-engine/domain` TypeScript Boilerplate

### `packages/tax-engine/domain/src/lib/money.ts`
```typescript
import Decimal from 'decimal.js';

export const TaxDecimal = Decimal.clone({
  precision: 28,
  rounding: Decimal.ROUND_HALF_UP,
});

export function toMoney(value: Decimal.Value): string {
  return new TaxDecimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

export function toInternalPrecision(value: Decimal.Value): Decimal {
  return new TaxDecimal(value).toDecimalPlaces(6, Decimal.ROUND_HALF_UP);
}
```

### `packages/tax-engine/domain/src/lib/jurisdictions/ethiopia.strategy.ts`
Implements Ethiopian Ministry of Revenues (MoR) rules under **VAT Proclamation No. 1341/2024** and **Directive No. 1142/2026**:
* **Currency:** `ETB`
* **Standard VAT:** `15%` (`0.15`)
* **Zero-Rated (`0%`) & Exempt (`0%`, no input credit):** Handled distinctly for reporting compliance.
* **Withholding Tax (WHT):**
  * **Income Tax Withholding (`2%`):** Applies when buyer is a designated withholding agent and gross goods supply > `10,000 ETB` or services > `3,000 ETB` (or `30%` penalty rate if supplier lacks a valid 10-digit TIN).
  * **VAT Withholding (`50%` of the `15%` VAT = `7.5%`):** Applies when buyer is a MoR-mandated VAT withholding agent (government bodies/SOEs).

```typescript
import { TaxDecimal, toInternalPrecision, toMoney } from '../money';
import {
  JurisdictionStrategy,
  TaxCalculationInput,
  TaxCalculationResult,
  TaxLineBreakdown,
} from '../types';

export class EthiopiaTaxStrategy implements JurisdictionStrategy {
  readonly jurisdictionCode = 'ET';
  readonly currency = 'ETB';

  private readonly STANDARD_VAT_RATE = new TaxDecimal('0.15');
  private readonly WHT_GOODS_THRESHOLD = new TaxDecimal('10000');
  private readonly WHT_SERVICES_THRESHOLD = new TaxDecimal('3000');
  private readonly WHT_STANDARD_RATE = new TaxDecimal('0.02');
  private readonly WHT_NO_TIN_PENALTY_RATE = new TaxDecimal('0.30');
  private readonly VAT_WITHHOLDING_SHARE = new TaxDecimal('0.50'); // 50% of 15% VAT

  calculate(input: TaxCalculationInput): TaxCalculationResult {
    let totalSubtotal = new TaxDecimal(0);
    let totalVatUnrounded = new TaxDecimal(0);
    let goodsSubtotal = new TaxDecimal(0);
    let servicesSubtotal = new TaxDecimal(0);

    const lines: TaxLineBreakdown[] = input.lines.map((line) => {
      const qty = new TaxDecimal(line.quantity);
      const unitPrice = new TaxDecimal(line.unitPrice);
      const grossLine = qty.mul(unitPrice);

      let netLine: typeof grossLine;
      let vatRate = new TaxDecimal(0);

      if (line.taxCategory === 'STANDARD') {
        vatRate = this.STANDARD_VAT_RATE;
        netLine = input.pricesIncludeTax
          ? grossLine.div(new TaxDecimal(1).add(vatRate))
          : grossLine;
      } else {
        // ZERO_RATED or EXEMPT
        netLine = grossLine;
      }

      const lineVat = toInternalPrecision(netLine.mul(vatRate));

      totalSubtotal = totalSubtotal.add(netLine);
      totalVatUnrounded = totalVatUnrounded.add(lineVat);

      if (line.supplyType === 'GOODS') {
        goodsSubtotal = goodsSubtotal.add(netLine);
      } else if (line.supplyType === 'SERVICES') {
        servicesSubtotal = servicesSubtotal.add(netLine);
      }

      return {
        lineId: line.lineId,
        taxCategory: line.taxCategory,
        netAmount: toMoney(netLine),
        taxRate: vatRate.toFixed(4),
        taxAmount: toMoney(lineVat),
        grossAmount: toMoney(netLine.add(lineVat)),
      };
    });

    const totalVat = totalVatUnrounded.toDecimalPlaces(2);

    // 1. Income Tax Withholding Calculation
    let incomeTaxWithheld = new TaxDecimal(0);
    if (input.buyer.isIncomeTaxWithholdingAgent) {
      const hasValidTin = Boolean(input.seller.tin && /^\d{10}$/.test(input.seller.tin));
      const whtRate = hasValidTin ? this.WHT_STANDARD_RATE : this.WHT_NO_TIN_PENALTY_RATE;

      if (goodsSubtotal.gt(this.WHT_GOODS_THRESHOLD)) {
        incomeTaxWithheld = incomeTaxWithheld.add(goodsSubtotal.mul(whtRate));
      }
      if (servicesSubtotal.gt(this.WHT_SERVICES_THRESHOLD)) {
        incomeTaxWithheld = incomeTaxWithheld.add(servicesSubtotal.mul(whtRate));
      }
    }

    // 2. VAT Withholding Calculation (Directive No. 1142/2026)
    let vatWithheld = new TaxDecimal(0);
    if (input.buyer.isVatWithholdingAgent && totalVat.gt(0)) {
      vatWithheld = totalVat.mul(this.VAT_WITHHOLDING_SHARE);
    }

    const roundedIncomeWht = incomeTaxWithheld.toDecimalPlaces(2);
    const roundedVatWht = vatWithheld.toDecimalPlaces(2);
    const grandTotal = totalSubtotal.add(totalVat);
    const netPayableToSeller = grandTotal.sub(roundedIncomeWht).sub(roundedVatWht);

    return {
      jurisdiction: 'ET',
      currency: 'ETB',
      subtotal: toMoney(totalSubtotal),
      totalTax: toMoney(totalVat),
      grandTotal: toMoney(grandTotal),
      withholding: {
        incomeTaxWithheld: toMoney(roundedIncomeWht),
        vatWithheld: toMoney(roundedVatWht),
        netPayableToSeller: toMoney(netPayableToSeller),
      },
      lines,
    };
  }
}
```

### `packages/tax-engine/domain/src/lib/tax-calculator.ts`
```typescript
import { EthiopiaTaxStrategy } from './jurisdictions/ethiopia.strategy';
import { JurisdictionStrategy, TaxCalculationInput, TaxCalculationResult } from './types';

export class TaxCalculator {
  private readonly strategies = new Map<string, JurisdictionStrategy>();

  constructor(strategies: JurisdictionStrategy[] = [new EthiopiaTaxStrategy()]) {
    for (const strategy of strategies) {
      this.strategies.set(strategy.jurisdictionCode.toUpperCase(), strategy);
    }
  }

Use code with caution.
registerStrategy(strategy: JurisdictionStrategy): void {
this.strategies.set(strategy.jurisdictionCode.toUpperCase(), strategy);
}
calculate(input: TaxCalculationInput): TaxCalculationResult {
const code = input.jurisdiction.toUpperCase();
const strategy = this.strategies.get(code);
if (!strategy) {
throw new Error(Unsupported tax jurisdiction: ${input.jurisdiction});
}
return strategy.calculate(input);
}
}
```

packages/tax-engine/domain/src/lib/tax-calculator.spec.ts

```typescript
import { TaxCalculator } from './tax-calculator';
describe('TaxCalculator - Ethiopia Jurisdiction (ET)', () => {
const calculator = new TaxCalculator();
it('calculates 15% standard VAT and 2% WHT for valid 10-digit TIN above threshold', () => {
const result = calculator.calculate({
jurisdiction: 'ET',
pricesIncludeTax: false,
seller: { tin: '0012345678' },
buyer: { isIncomeTaxWithholdingAgent: true, isVatWithholdingAgent: false },
lines: [
{
lineId: 'item-1',
supplyType: 'GOODS',
taxCategory: 'STANDARD',
quantity: '2',
unitPrice: '6000.00', // 12,000 ETB (> 10,000 threshold)
},
],
});
expect(result.subtotal).toBe('12000.00');
expect(result.totalTax).toBe('1800.00');
expect(result.grandTotal).toBe('13800.00');
expect(result.withholding.incomeTaxWithheld).toBe('240.00'); // 2% of 12,000
expect(result.withholding.netPayableToSeller).toBe('13560.00');
});
it('applies 30% penalty WHT when seller lacks a valid 10-digit TIN and splits 50% VAT WHT', () => {
const result = calculator.calculate({
jurisdiction: 'ET',
pricesIncludeTax: false,
seller: { tin: null },
buyer: { isIncomeTaxWithholdingAgent: true, isVatWithholdingAgent: true },
lines: [
{
lineId: 'srv-1',
supplyType: 'SERVICES',
taxCategory: 'STANDARD',
quantity: '1',
unitPrice: '5000.00', // 5,000 ETB (> 3,000 service threshold)
},
],
});
expect(result.totalTax).toBe('750.00');
expect(result.withholding.incomeTaxWithheld).toBe('1500.00'); // 30% penalty
expect(result.withholding.vatWithheld).toBe('375.00'); // 50% of 750 VAT
expect(result.withholding.netPayableToSeller).toBe('3875.00'); // 5750 - 1500 - 375
});
});
```

5. NestJS TaxEngineService & Dual-Mode Client Setup


Contract Port (packages/tax-engine/contracts/src/lib/tax-engine.port.ts)

```typescript
import { TaxCalculationInput, TaxCalculationResult } from './types';
export const TAX_ENGINE_PORT = Symbol('TAX_ENGINE_PORT');
export interface TaxEnginePort {
calculate(input: TaxCalculationInput): Promise;
}
```

Dual-Mode NestJS Module (packages/tax-engine/client/src/lib/tax-engine-client.module.ts)

Switch between In-Process Library Mode and Remote Microservice Mode via TAX_ENGINE_MODE=LOCAL | REMOTE.
```typescript
import { DynamicModule, Global, Injectable, Module } from '@nestjs/common';
import { HttpModule, HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { TaxCalculator } from '@org/tax-engine/domain';
import {
TAX_ENGINE_PORT,
TaxCalculationInput,
TaxCalculationResult,
TaxEnginePort,
} from '@org/tax-engine/contracts';
@Injectable()
export class LocalTaxEngineAdapter implements TaxEnginePort {
private readonly calculator = new TaxCalculator();
async calculate(input: TaxCalculationInput): Promise {
return this.calculator.calculate(input);
}
}
@Injectable()
export class RemoteHttpTaxEngineAdapter implements TaxEnginePort {
constructor(
private readonly http: HttpService,
private readonly baseUrl: string,
) {}
async calculate(input: TaxCalculationInput): Promise {
const { data } = await firstValueFrom(
this.http.post(${this.baseUrl}/v1/tax/calculate, input),
);
return data;
}
}
@Global()
@Module({})
export class TaxEngineClientModule {
static register(): DynamicModule {
const mode = process.env['TAX_ENGINE_MODE'] ?? 'LOCAL';
if (mode === 'REMOTE') {
const baseUrl = process.env['TAX_ENGINE_URL'] ?? 'http://tax-engine:3333';
return {
module: TaxEngineClientModule,
imports: [HttpModule.register({ timeout: 3000 })],
providers: [
{
provide: TAX_ENGINE_PORT,
inject: [HttpService],
useFactory: (http: HttpService) => new RemoteHttpTaxEngineAdapter(http, baseUrl),
},
],
exports: [TAX_ENGINE_PORT],
};
}
return {
module: TaxEngineClientModule,
providers: [
{
provide: TAX_ENGINE_PORT,
useClass: LocalTaxEngineAdapter,
},
],
exports: [TAX_ENGINE_PORT],
};
}
}
```

Consumer Usage (Checkout / Invoicing / Billing)

```typescript
@Injectable()
export class InvoicingService {
constructor(
@Inject(TAX_ENGINE_PORT) private readonly taxEngine: TaxEnginePort,
) {}
async createInvoiceDraft(dto: CreateInvoiceDto) {
const taxResult = await this.taxEngine.calculate(dto.taxPayload);
// Persist immutable taxResult snapshot via Prisma
}
}
```

6. Prisma Immutable Audit & Snapshot Persistence

Never recalculate historical invoices dynamically. Persist the exact output returned by TaxEnginePort alongside the rule version hash.
```prisma
model TaxCalculationAudit {
id                  String   @id @default(uuid())
documentId          String   @unique
documentType        String   // CHECKOUT | INVOICE | CREDIT_NOTE | SUBSCRIPTION
jurisdiction        String   // e.g., "ET", "DE", "AE"
currency            String   // e.g., "ETB"
subtotal            Decimal  @db.Decimal(19, 4)
totalTax            Decimal  @db.Decimal(19, 4)
incomeTaxWithheld   Decimal  @db.Decimal(19, 4)
vatWithheld         Decimal  @db.Decimal(19, 4)
grandTotal          Decimal  @db.Decimal(19, 4)
netPayableToSeller  Decimal  @db.Decimal(19, 4)
requestSnapshot     Json
responseSnapshot    Json
createdAt           DateTime @default(now())
@@index([jurisdiction, createdAt])
}
```

<FollowUp>
Would you like me to generate:
* The **multi-region EU VAT / GCC GST strategy** classes (reverse-charge B2B & destination-based rules)
* The **standalone `apps/tax-engine` controller** and `packages/tax-engine/contracts` Zod schemas
* A **codemaid/ESLint rule** to automatically block legacy tax math in your Nx workspace

Let me know which piece you want to add next.
</FollowUp>
