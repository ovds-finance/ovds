# Hover to Reveal — Detailed Listing & Summary Cards

## Concept
Show more information on demand without navigating away. Two complementary patterns:

1. **Inline detail columns** — show created date, due date, reference fields directly on the row
2. **Summary card pop-up** — hovering the document number/ID reveals a card with key fields

## When to Use
- Invoice list page → hover invoice number → show customer name, item summary, status, payment status
- Bill list page → hover bill number → show vendor name, item summary, status, payment status
- Transfer list → show reference number inline (no hover needed — always visible)

## Summary Card Implementation

```tsx
interface SummaryCardProps {
  customerName: string;
  status: string;
  itemCount: number;
  total: number;
  currency: string;
  paymentStatus: string;
}

// Anchor element (the hoverable trigger)
<div className="group relative inline-block">
  {/* Trigger */}
  <button className="font-mono text-sm font-semibold text-[var(--pro-azure-text)] hover:underline">
    {invoice.number}
  </button>

  {/* Floating summary card */}
  <div className={[
    'absolute left-0 top-full mt-1.5 z-50 w-72',
    'bg-white dark:bg-slate-800',
    'border border-slate-200 dark:border-slate-700',
    'rounded-xl shadow-xl shadow-slate-900/10',
    'p-4 space-y-2.5',
    // Visibility: hidden by default, shown on group-hover
    'invisible opacity-0 group-hover:visible group-hover:opacity-100',
    'transition-all duration-150',
    // Prevent card from being clipped by table overflow
    'pointer-events-none',
  ].join(' ')}>
    <div className="flex items-center justify-between">
      <p className="text-sm font-bold text-slate-900 dark:text-white">{customerName}</p>
      <StatusBadge status={status} />
    </div>
    <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
      <div className="flex justify-between">
        <span>Items</span>
        <span className="font-semibold text-slate-700 dark:text-slate-300">{itemCount}</span>
      </div>
      <div className="flex justify-between">
        <span>Total</span>
        <span className="font-semibold text-slate-700 dark:text-slate-300">
          {currency} {total.toLocaleString()}
        </span>
      </div>
      <div className="flex justify-between">
        <span>Payment</span>
        <PaymentStatusBadge status={paymentStatus} />
      </div>
    </div>
  </div>
</div>
```

## Inline Detail Columns
Show additional columns that were previously hidden or only accessible on the detail page:

```tsx
// Invoice row — always-visible detail columns
<div className="text-xs text-slate-500">
  <span>Created: {formatDate(invoice.createdAt)}</span>
  <span className="mx-2 text-slate-300">·</span>
  <span>Due: {formatDate(invoice.dueDate)}</span>
</div>
```

## Accessibility
- Summary cards use `pointer-events-none` so they don't block adjacent elements
- Provide a fallback link to the detail page for keyboard users
- Don't rely solely on hover — ensure all critical actions are reachable via keyboard

## Overflow Handling
List pages with many columns need `overflow-visible` on the table container (or `overflow-x-scroll` if horizontal scroll is acceptable) so summary cards are not clipped.

```tsx
// ✅ Allow cards to overflow the table
<div className="relative overflow-visible">
  {rows}
</div>

// ❌ This clips summary cards
<div className="overflow-hidden">
  {rows}
</div>
```
