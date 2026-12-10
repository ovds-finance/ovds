# Future-Oriented Report

## Concept
A dashboard report that displays **upcoming payments** — both amounts owed to the business (receivables) and amounts the business owes (payables) — projected over a configurable time horizon.

Helps with: cash flow planning, budgeting, fund allocation decisions.

## Key UX Principles (from Ovds 3.0)
- Cleaner layout than prior aged-payables/receivables views — no raw tables, visual timeline or bar chart
- Can be **pinned** to the home dashboard (see `favorites.md`)
- Shows both directions: incoming (customers) and outgoing (vendors)
- Grouped by time bucket: overdue, this week, next 7 days, next 30 days, 30+ days

## Data Shape

```ts
interface FuturePayment {
  id: string;
  documentNumber: string;
  documentType: 'invoice' | 'bill';
  counterparty: string;   // customer or vendor name
  currency: string;
  amount: number;
  dueDate: string;        // ISO date
  daysUntilDue: number;   // negative = overdue
  status: 'unpaid' | 'partial' | 'sent';
}

interface FutureReportData {
  asOf: string;
  overdue: FuturePayment[];
  dueThisWeek: FuturePayment[];
  dueNext7Days: FuturePayment[];
  dueNext30Days: FuturePayment[];
  dueLater: FuturePayment[];
  totalReceivable: number;
  totalPayable: number;
  currency: string;
}
```

## Bucket Color Coding
| Bucket | Badge color |
|--------|------------|
| Overdue | `bg-rose-100 text-rose-700 border-rose-200` |
| This week | `bg-amber-100 text-amber-700 border-amber-200` |
| Next 7 days | `bg-yellow-100 text-yellow-700 border-yellow-200` |
| Next 30 days | `bg-[var(--pro-azure-50)] text-[var(--pro-azure-text)] border-[var(--pro-azure-100)]` |
| Later | `bg-slate-100 text-slate-500 border-slate-200` |

## Component Skeleton

```tsx
const FutureReport: React.FC<{ data: FutureReportData }> = ({ data }) => (
  <div className="space-y-6">
    {/* Summary totals */}
    <div className="grid grid-cols-2 gap-4">
      <SummaryCard
        label="Incoming (Receivable)"
        amount={data.totalReceivable}
        currency={data.currency}
        color="green"
        icon={<TrendingUp />}
      />
      <SummaryCard
        label="Outgoing (Payable)"
        amount={data.totalPayable}
        currency={data.currency}
        color="rose"
        icon={<TrendingDown />}
      />
    </div>

    {/* Bucketed lists */}
    {[
      { key: 'overdue',      label: 'Overdue',       items: data.overdue },
      { key: 'thisWeek',     label: 'This Week',     items: data.dueThisWeek },
      { key: 'next7',        label: 'Next 7 Days',   items: data.dueNext7Days },
      { key: 'next30',       label: 'Next 30 Days',  items: data.dueNext30Days },
    ].filter(b => b.items.length > 0).map(bucket => (
      <PaymentBucket key={bucket.key} label={bucket.label} items={bucket.items} />
    ))}
  </div>
);
```

## Pinning to Dashboard
Wrap the report in a dashboard widget component and expose a `pinnable` prop. When pinned,
the widget ID is stored in the user's dashboard layout (see `favorites.md` for the persistence pattern).

## API Endpoint
```
GET /reports/future-payments?currency=ETB&horizon=30&type=both
```
Returns `FutureReportData`. Horizon is days from today.
