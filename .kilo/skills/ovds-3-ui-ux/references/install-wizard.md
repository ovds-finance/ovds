# Installation Wizard (3-Step)

## Core Principle
> "Users go to the installation page to install the software, not to learn their PHP or ORMr cURL versions."
> — Ovds 3.0 design rationale

Show only what the user needs to complete the installation. No bloated server-info dumps.

## Ovds 3.0's 3 Steps

| Step | Purpose | Fields |
|------|---------|--------|
| 1. Language | Set default UI language | Language picker (50+ languages) |
| 2. Database | Connect to the database | Host, port, username, password, database name |
| 3. Admin | Create the owner account | Company name, company email, admin email, admin password |

## OVDS Adaptation

OVDS's `InstallWizard` at `/install` follows the same 3-step structure adapted for the stack:

| Step | OVDS Implementation | Route param |
|------|-------------------|------------|
| 1. Language | Grid of supported languages with flags | `?step=language` |
| 2. Database | Auto-pings `/health/db`, shows architecture diagram | `?step=database` |
| 3. Admin/Company | Company + SUPERADMIN form with password strength | `?step=admin` |

## Page Location
- File: `apps/frontend/src/pages/InstallWizard.tsx`
- Route: `/install` (registered in `app.tsx` ROUTES with `layout: 'wizard'`)
- Shell: `WizardShell` — auto-renders 3-step vertical stepper on left, content on right

## WizardShell Handle (from app.tsx)
```ts
['/install', InstallWizard, {
  layout: 'wizard',
  wizard: {
    title: 'Install OVDS',
    description: 'Set up your language, database, and admin account',
    stepParam: 'step',
    variant: 'vertical',
    exitOnFirstBack: false,
    completionRoute: '/dashboard',
    steps: [
      { id: 'language', label: 'Language',        description: 'Choose your UI language and region' },
      { id: 'database', label: 'Database',        description: 'Verify PostgreSQL connectivity' },
      { id: 'admin',    label: 'Company & Admin', description: 'Register company and create SUPERADMIN' },
    ],
  },
}]
```

## Step Navigation Pattern
Navigation is **URL-param driven** — WizardShell reads `?step=<id>` and highlights the correct step.
Page components push to this param themselves:

```ts
const [searchParams, setSearchParams] = useSearchParams();
const goToStep = (id: string) =>
  setSearchParams(prev => {
    const next = new URLSearchParams(prev);
    next.set('step', id);
    return next;
  });
```

## Step 1 — Language
- 12 languages displayed as a 3-column grid
- Each card shows: flag emoji, English name, native name
- Selected card gets `border-[var(--pro-azure)] bg-[var(--pro-azure-50)]` styling
- RTL language detection: show a warning banner if selected language is RTL
- "Continue" button always enabled (default = English)

## Step 2 — Database
- **Auto-ping on mount**: calls `GET /health/db` immediately, no manual trigger needed
- Architecture diagram: Browser → NestJS API → PostgreSQL (animated status on DB node)
- Success state: green card showing db name, version, latency
- Error state: red card with troubleshooting checklist:
  1. Ensure `pnpm nx serve backend` is running
  2. Check `packages/database/prisma/schema.prisma` datasource URL
  3. Verify `DATABASE_URL` in `apps/backend/.env`
  4. Run `pnpm prisma db push --schema=packages/database/prisma/schema.prisma`
- "Continue" button is **disabled** until DB ping succeeds
- "Re-test" button to retry

## Step 3 — Admin & Company
Fields:
- Company name (required)
- Company email (required, validated)
- Timezone (select, defaults to `Africa/Addis_Ababa`)
- Admin email (required, validated)
- Admin password (required, ≥8 chars, strength meter)
- Confirm password (must match)

Password strength meter — 5-point score:
| Score | Label | Bar color |
|-------|-------|----------|
| 1 | Weak | `bg-rose-400` |
| 2 | Fair | `bg-amber-400` |
| 3 | Good | `bg-yellow-400` |
| 4 | Strong | `bg-[var(--pro-azure)]` |
| 5 | Great | `bg-[var(--pro-azure)]` |

Scoring criteria: length ≥ 8, length ≥ 12, has uppercase, has digit, has symbol.

## API Call (final submit)
```ts
POST /install/setup
{
  language:     "en",
  companyName:  "Tesfay Mehari SE",
  companyEmail: "info@acme.com",
  adminEmail:   "admin@acme.com",
  adminPassword: "...",
  timezone:     "Africa/Addis_Ababa"
}
```

**Backend storage note:** `Company` model has no top-level `email` column.
`companyEmail` is stored in `Company.settings` (a `String? @db.LongText` column)
as a JSON-stringified object:
```ts
settings: JSON.stringify({ timezone: dto.timezone, contactEmail: dto.companyEmail })
```
To read it later: `JSON.parse(company.settings ?? '{}').contactEmail`.

## Done Screen
- Navigates to `/install/done?company=<encoded-name>` — **outside** WizardShell chrome
- `InstallDoneScreen` (named export from `InstallWizard.tsx`) reads `?company=` via `useSearchParams`
- Canvas confetti via `ResizeObserver` (avoids 0-width on first paint)
- "Welcome to OVDS, {companyName}!" headline
- Quick-links using `<Link to>`: Company Profile, Invite Team, App Store
- "Go to Dashboard" CTA → `navigate('/dashboard', { replace: true })`

## UX Rules Summary
1. Never show server metrics or version info unless something is wrong
2. Auto-test DB on load — don't make users click a test button first
3. Block forward progress until DB is confirmed connected
4. Provide inline troubleshooting instead of linking to external docs
5. Done screen = celebration, not a settings dump

## Source
Patterns derived from [Ovds 3.0 install docs](https://Ovds.com/hc/docs/on-premise/installation/)
and [Ovds blog post](https://Ovds.com/blog/getting-started-installation-update).
*Content was rephrased for compliance with licensing restrictions.*
