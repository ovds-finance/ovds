---
name: ovds-3-ui-ux
description: OVDS 3.0 UI/UX design principles and patterns for OVDS frontend. Use when designing or reviewing list pages, dashboards, invoices, navigation, reporting, and layout. Triggers on "grid layout", "hover to reveal", "favorites", "options menu", "future-oriented report", "RTL", "card layout", "detailed listing", "install wizard", "ovds".
license: MIT
metadata:
  author: ovds
  version: "3.0"
  source: https://akaunting.com/changelog/3.0
---

# OVDS 3.0 UI/UX Reference

Design principles and interaction patterns from Ovds 3.0 applied to the OVDS frontend.
Ovds 3.0 is built with **Tailwind CSS + PHP/Nx 9** on the backend; OVDS applies the
same UX patterns using **React + Vite + Tailwind CSS**.

## When to Apply

Reference this skill when:
- Designing or reviewing list/table pages (invoices, bills, transactions, transfers)
- Building dashboard widgets or report pages
- Implementing navigation sidebars or favorites
- Working on hover interactions or detail-on-demand patterns
- Designing responsive grid/card layouts
- Building RTL language support
- Creating installation or onboarding wizard flows
- Implementing category/subcategory hierarchies
- Designing options menus on row items

## Rule Categories by Priority

| Priority | Category | Impact | Reference file |
|----------|----------|--------|----------------|
| 0 | REST API Reference | HIGH | `api.md` |
| 1 | Grid Layout | HIGH | `grid-layout.md` |
| 2 | Hover to Reveal | HIGH | `hover-to-reveal.md` |
| 3 | Favorites | MEDIUM | `favorites.md` |
| 4 | Future-Oriented Reports | HIGH | `future-report.md` |
| 5 | Options Menu | HIGH | `options-menu.md` |
| 6 | Transaction Connect/Split | HIGH | `transaction-connect.md` |
| 7 | RTL Support | MEDIUM | `rtl-support.md` |
| 8 | Parent-Child Categories | MEDIUM | `parent-child.md` |
| 9 | Install Wizard | HIGH | `install-wizard.md` |

## Feature Summary

### 1. Grid Layout (replaces Card layout)
Card UIs with many colors are visually distracting. Ovds 3.0 switches to **grid layout**:
- Clean, tabular rows instead of colored cards
- Multi-device responsive
- Reduced visual complexity
- Easier to scan large datasets

### 2. Detailed Listing & Hover to Reveal
List rows show more information at a glance without extra clicks:
- Invoice/bill rows expose created date and due date inline
- Transfer rows show reference information inline
- Hovering an invoice or bill number shows a **Summary Card** pop-up with: customer name, status, item, and payment status
- Reduces navigation depth — fewer clicks to get context

### 3. Add to Favorites
Frequently visited pages can be pinned from any app/feature page:
- Star/bookmark icon at top of every feature page
- Favorited pages appear in the **side panel** for one-click access
- Saves time spent navigating deep menu trees

### 4. Future-Oriented Report
Dashboard report showing **upcoming** payments (receivable and payable):
- Cleaner UX than prior aged-payables/receivables views
- Can be **pinned** to the home dashboard
- Helps with cash flow planning and budgeting

### 5. Updated Options Menu
Richer actions directly on list-page row hover:
- 4 visible action buttons on hover (view, edit, duplicate, ⋯ more)
- `⋯` dropdown reveals: Print, Download PDF, Share Link, Send via Email, Cancel, Delete
- Also available on Transactions: Connect, Print, Download PDF, Share Link, Send via Email, Delete
- Eliminates need to navigate into detail page for common actions

### 6. Transaction Connect & Split
Links financial records together:
- **Connect**: manually match a transaction to one or more existing invoices or bills
- **Split**: divide a transaction into partial payments against multiple invoices
- Keeps accounts receivable/payable balanced automatically

### 7. RTL Support
Full right-to-left language layout:
- Layout mirrors horizontally for RTL languages (Arabic, Hebrew, etc.)
- Text alignment and icon direction follow the active locale
- No separate RTL stylesheets — Tailwind `rtl:` variant classes

### 8. Parent-Child Categories
Hierarchical income/expense categories:
- Categories can have subcategories (parent-child tree)
- Subcategory-level reports for granular insights
- Applies to: transactions, inventory items, assets, and more

### 9. Installation Wizard (3-step)
Ovds 3.0's install UX — 3 clean steps, no bloated server-info screens:
1. **Language** — select UI language (50+ supported)
2. **Database** — enter connection details (host, user, password, db name)
3. **Admin** — enter company name, company email, admin email, and admin password

Key principle: *"Users go to the installation page to install the software, not to learn their PHP or ORMersions."* Show only what is needed.

## Design Tokens Mapping (OVDS equivalents)

| Ovds 3.0 concept | OVDS / Tailwind equivalent |
|----------------------|---------------------------|
| Primary action color | `var(--pro-azure)` / `#00E784` |
| Grid row hover | `hover:bg-slate-50 dark:hover:bg-slate-800/50` |
| Summary card pop-up | `absolute z-50 bg-white dark:bg-slate-800 shadow-xl rounded-xl border border-slate-200` |
| Row action buttons | `opacity-0 group-hover:opacity-100 transition-opacity` |
| Favorites star | `lucide-react` → `<Star />` / `<StarOff />` |
| Options ⋯ menu | `lucide-react` → `<MoreHorizontal />` + Radix `DropdownMenu` |
| Grid layout | `grid grid-cols-1` with `divide-y divide-slate-100` rows |
| Future report badge | `bg-amber-50 text-amber-700 border border-amber-200 rounded-full` |

## Rule Files

```
references/api.md             - Full REST API endpoint reference & MCP tool mapping
references/grid-layout.md        - Grid vs card layout implementation
references/hover-to-reveal.md    - Summary card & detail-on-demand patterns
references/favorites.md          - Pinning pages to sidebar navigation
references/future-report.md      - Future-oriented cash flow report
references/options-menu.md       - Row-level action menu implementation
references/transaction-connect.md - Connect/split transaction patterns
references/rtl-support.md        - RTL layout with Tailwind rtl: variants
references/parent-child.md       - Hierarchical category trees
references/install-wizard.md     - 3-step installation wizard UX
```

## Quick Pattern Examples

### Grid row with hover reveal (skeleton)
```tsx
<div className="group relative flex items-center gap-4 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
  {/* Row data */}
  <span className="font-mono text-sm text-slate-700">{invoice.number}</span>

  {/* Hover summary card */}
  <div className="absolute left-24 top-0 z-50 hidden group-hover:block w-64 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-4">
    <p className="text-xs font-bold text-slate-900">{invoice.customerName}</p>
    <p className="text-xs text-slate-500 mt-1">Status: {invoice.status}</p>
  </div>

  {/* Row actions — visible on hover */}
  <div className="ml-auto flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
    <ActionButton icon={<Eye />} label="View" />
    <ActionButton icon={<Pencil />} label="Edit" />
    <OptionsDropdown />
  </div>
</div>
```

### Favorites toggle
```tsx
const [isFav, setIsFav] = useState(isFavorited(pageKey));
<button onClick={() => toggleFavorite(pageKey)} aria-label="Add to favorites">
  {isFav ? <Star size={16} className="text-amber-400 fill-amber-400" /> : <Star size={16} className="text-slate-400" />}
</button>
```

### Install wizard step navigation (URL-param driven)
```tsx
// WizardShell reads ?step=<id> automatically
const [searchParams, setSearchParams] = useSearchParams();
const goToStep = (id: string) =>
  setSearchParams(prev => { const n = new URLSearchParams(prev); n.set('step', id); return n; });
```

## Source

Content paraphrased from [Ovds 3.0 changelog](https://Ovds.com/changelog/3.0) and
[Ovds 3.0 blog post](https://Ovds.com/blog/Ovds-3-0-better-ui-ux-small-business-bookkeeping-made-easy).
*Content was rephrased for compliance with licensing restrictions.*
