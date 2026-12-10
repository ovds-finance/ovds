# Grid Layout (replaces Card Layout)

## Problem with Card Layout
Card UI designs use many colors and visual containers that become distracting when large datasets are displayed. They also scale poorly on smaller screens.

## Ovds 3.0 Solution
Replaced card layout with a **grid/row-based layout**:
- Clean horizontal rows separated by subtle dividers
- Consistent column widths across all list pages
- Responsive — works on mobile, tablet, and desktop without a separate mobile view
- Reduced color noise — status shown via small badges, not full card backgrounds

## OVDS Implementation Pattern

### List page structure
```tsx
{/* Grid container — replaces a card grid */}
<div className="divide-y divide-slate-100 dark:divide-slate-800">
  {items.map(item => (
    <div key={item.id} className="group flex items-center gap-4 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
      {/* Columns */}
    </div>
  ))}
</div>
```

### When to still use cards
Cards are appropriate for:
- Dashboard summary metrics (KPI cards)
- Empty states
- Feature highlights on marketing/onboarding pages

For data lists (invoices, bills, contacts, transactions) — **always use grid rows**.

## Responsive Grid Columns
```tsx
// Desktop: full column set
// Tablet: hide secondary columns
// Mobile: show only primary columns
<div className="grid items-center gap-4"
  style={{ gridTemplateColumns: 'auto 1fr auto auto auto' }}>
  <Checkbox />
  <EntityNameCell />
  <AmountCell className="hidden sm:block" />
  <StatusBadge className="hidden md:block" />
  <ActionsCell />
</div>
```

## Spacing & Dividers
- Row height: `py-3` (12px top + bottom) for standard density
- Row height: `py-2` for compact/dense tables
- Divider: `divide-y divide-slate-100 dark:divide-slate-800`
- No outer border on individual rows — the container handles it
- Container border: `border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden`
