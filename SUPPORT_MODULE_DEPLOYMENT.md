# Support Management Module — Deployment Guide

## Status: Implementation Complete ✅

**Date:** December 4, 2026  
**Version:** 1.0.0

---

## What Was Built

A complete Support Management system for the OVDS platform:

- ✅ **Phase 1**: Module foundation (Prisma schema, TypeScript types, DTOs)
- ✅ **Phase 2**: Backend implementation (NestJS controllers, services, cron jobs)
- ✅ **Phase 3**: MOR Portal UI (React components)

---

## Files Created (33 Total)

### Module Package (`packages/modules/support/`)
```
├── package.json
├── project.json
├── tsconfig.json
├── tsconfig.build.json
├── README.md
└── src/
    ├── index.ts
    ├── support.module-app.ts
    ├── domain/
    │   ├── index.ts
    │   ├── support-module.ts         ← ModuleApp class
    │   └── types.ts                  ← Enums, constants
    ├── dto/
    │   ├── index.ts
    │   ├── create-ticket.dto.ts
    │   ├── update-ticket.dto.ts
    │   └── search-ticket.dto.ts
    ├── backend/
    │   ├── support.module.ts         ← NestJS @Module
    │   ├── controllers/
    │   │   ├── tickets.controller.ts ← 11 endpoints
    │   │   ├── dashboard.controller.ts
    │   │   └── reports.controller.ts
    │   ├── services/
    │   │   ├── ticket.service.ts
    │   │   ├── sla.service.ts
    │   │   └── notification.service.ts
    │   └── jobs/
    │       └── sla-check.job.ts      ← Cron every 15 min
    └── web/
        └── index.ts
```

### MOR Portal Pages (`apps/ovds-mor/src/pages/support/`)
```
├── index.ts
├── DashboardPage.tsx           ← Stats overview
├── TicketListPage.tsx          ← Table + filters
├── TicketDetailPage.tsx        ← Ticket detail with tabs
└── CreateTicketPage.tsx        ← Create ticket form
```

### Database
- `packages/database/prisma/schema.prisma` — 5 models + 3 enums appended ✅

### Backend Integration
- `apps/backend/src/app.module.ts` — SupportModule imported ✅

### Documentation
- `docs/srs/MOR_SUPPORT_MANAGEMENT_SRS.md`
- `docs/srs/MOR_SUPPORT_ARCHITECTURE_REVIEW.md`
- `.changeset/support-management-module.md`

---

## Deployment Steps

### 1. Database Migration (REQUIRED)

**Prerequisites:**
- MySQL server running at `127.0.0.1:3306`
- Database `usc` exists
- Root password configured in `.env`

**Run migration:**
```bash
cd c:\xampp\htdocs\ovds

# Option 1: Using Prisma CLI directly
pnpm prisma migrate dev --name add-support-module --schema=packages/database/prisma/schema.prisma

# Option 2: Using Nx task
pnpm nx run database:migrate:dev
```

**Expected Output:**
```
✔ Prisma Migrate created 1 new migration
✔ Applied 1 migration in X ms
  - add-support-module

Prisma Client generated
```

**What Gets Created:**
- `support_tickets` table
- `ticket_comments` table
- `ticket_attachments` table
- `ticket_history` table
- `sla_policies` table
- 3 enums: `TicketStatus`, `TicketSeverity`, `TicketCategory`
- Relations to `User`, `Company`, `Invoice` tables

### 2. Generate Prisma Client

```bash
pnpm prisma generate --schema=packages/database/prisma/schema.prisma
```

### 3. Start Backend

```bash
# Development mode
pnpm nx serve backend

# Or via bun
bun run dev
```

**Backend will start at:** `http://localhost:3000`

### 4. Verify Backend Endpoints

Test that the support API is available:

```bash
# Health check (replace <JWT> with actual token)
curl http://localhost:3000/api/support/dashboard/stats \
  -H "Authorization: Bearer <JWT>"

# Should return:
# { "open": 0, "inProgress": 0, "escalated": 0, ... }
```

### 5. Start MOR Portal (Optional for UI Testing)

```bash
pnpm nx serve ovds-mor

# MOR Portal will start at: http://localhost:4201
```

### 6. Register Support Routes

The routes need to be registered in the MOR app router. Add to `apps/ovds-mor/src/App.tsx` (or equivalent router file):

```typescript
import {
  SupportDashboardPage,
  TicketListPage,
  TicketDetailPage,
  CreateTicketPage,
} from './pages/support';

// Add to routes array:
{
  path: '/support',
  element: <ProtectedRoute><SupportLayout /></ProtectedRoute>,
  children: [
    { index: true, element: <SupportDashboardPage /> },
    { path: 'tickets', element: <TicketListPage /> },
    { path: 'tickets/new', element: <CreateTicketPage /> },
    { path: 'tickets/:id', element: <TicketDetailPage /> },
  ],
  handle: { permission: 'support.ticket.view' }
}
```

### 7. Seed Permissions (Optional)

Add support permissions to RBAC seed data:

```sql
INSERT INTO permissions (key, label, category) VALUES
  ('support.ticket.create', 'Create Support Tickets', 'support'),
  ('support.ticket.view', 'View Support Tickets', 'support'),
  ('support.ticket.update', 'Update Support Tickets', 'support'),
  ('support.ticket.assign', 'Assign Tickets', 'support'),
  ('support.ticket.escalate', 'Escalate Tickets', 'support'),
  ('support.ticket.close', 'Close Tickets', 'support'),
  ('support.dashboard.view', 'View Support Dashboard', 'support'),
  ('support.reports.view', 'View Support Reports', 'support');
```

---

## Testing

### Create Test Ticket (curl)

```bash
curl -X POST http://localhost:3000/api/support/tickets \
  -H "Authorization: Bearer <JWT>" \
  -H "Content-Type: application/json" \
  -d '{
    "subject": "Test ticket - VAT calculation error",
    "description": "The system is showing incorrect VAT amount on invoice INV-2026-0042",
    "category": "VAT_CALCULATION",
    "severity": "HIGH"
  }'
```

**Expected Response:**
```json
{
  "id": "uuid",
  "ticketNumber": "2026-12-TKT-0001",
  "subject": "Test ticket - VAT calculation error",
  "status": "OPEN",
  "severity": "HIGH",
  "slaDeadline": "2026-12-04T16:16:00.000Z",
  "createdAt": "2026-12-04T08:16:00.000Z"
}
```

### List Tickets

```bash
curl http://localhost:3000/api/support/tickets?status=OPEN \
  -H "Authorization: Bearer <JWT>"
```

### View Dashboard Stats

```bash
curl http://localhost:3000/api/support/dashboard/stats \
  -H "Authorization: Bearer <JWT>"
```

---

## Production Deployment

### Pre-Deployment Checklist

- [ ] **Database migration** run successfully
- [ ] **Prisma client** regenerated
- [ ] **Environment variables** configured:
  - `DATABASE_URL` pointing to production MySQL
  - `REDIS_ENABLED=true` (for BullMQ cron jobs)
  - Email/SMS provider credentials
- [ ] **SLA cron job** enabled (runs every 15 min)
- [ ] **Permissions** seeded in production DB
- [ ] **Role assignments** updated (MOR_OFFICER gets all support permissions)
- [ ] **Monitoring** alerts configured for SLA breaches

### Production Configuration

**Email Notifications:**
Configure SMTP in `.env` or use existing MailService:
```bash
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USER=support@ovds.gov.et
MAIL_PASSWORD=<password>
```

**SMS Notifications (Telebirr/CBE):**
Configure SMS gateway credentials for CRITICAL/HIGH severity alerts.

### Scaling Considerations

- **Database indexes** are already optimized (10+ indexes on support tables)
- **Cron job** runs in-process — for multi-server deploys, use BullMQ with Redis
- **File attachments** should be stored in S3/Azure Blob (not implemented yet)

---

## Troubleshooting

### Issue: Migration Fails

```
Error: Can't reach database server at `127.0.0.1:3306`
```

**Solution:**
1. Start XAMPP MySQL server
2. Verify connection: `mysql -u root -h 127.0.0.1 -P 3306`
3. Retry migration

### Issue: Backend Won't Start

```
Error: Cannot find module '@ovds/modules-support'
```

**Solution:**
```bash
# Rebuild support module
pnpm nx build modules-support

# Or rebuild all
pnpm nx run-many --target=build --all
```

### Issue: UI Shows "Failed to fetch tickets"

**Possible causes:**
1. Backend not running → Start: `pnpm nx serve backend`
2. JWT token expired → Re-login
3. User lacks `support.ticket.view` permission → Assign permission
4. CORS issue → Check backend CORS config

### Issue: SLA Cron Job Not Running

**Check:**
```typescript
// In backend logs, should see every 15 min:
[SlaCheckJob] SLA breach check started at 2026-12-04T08:00:00.000Z
```

**Solution:**
- Verify `ScheduleModule` is imported in AppModule
- Check if `REDIS_ENABLED=true` and Redis is running
- Review `@Cron` decorator syntax in `sla-check.job.ts`

---

## API Documentation

### Endpoints Summary

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/support/tickets` | `support.ticket.create` | Create ticket |
| `GET` | `/api/support/tickets` | `support.ticket.view` | List tickets |
| `GET` | `/api/support/tickets/:id` | `support.ticket.view` | Get ticket |
| `PATCH` | `/api/support/tickets/:id` | `support.ticket.update` | Update ticket |
| `POST` | `/api/support/tickets/:id/assign` | `support.ticket.assign` | Assign officer |
| `POST` | `/api/support/tickets/:id/escalate` | `support.ticket.escalate` | Escalate |
| `POST` | `/api/support/tickets/:id/resolve` | `support.ticket.update` | Resolve |
| `POST` | `/api/support/tickets/:id/close` | `support.ticket.close` | Close |
| `GET` | `/api/support/tickets/:id/comments` | `support.ticket.view` | Get comments |
| `POST` | `/api/support/tickets/:id/comments` | `support.ticket.create` | Add comment |
| `GET` | `/api/support/tickets/:id/history` | `support.ticket.view` | Audit trail |
| `GET` | `/api/support/dashboard/stats` | `support.dashboard.view` | Dashboard |
| `GET` | `/api/support/reports/sla-compliance` | `support.reports.view` | SLA report |
| `POST` | `/api/support/reports/export` | `support.reports.view` | CSV export |

---

## Monitoring & Metrics

### Key Metrics to Track

| Metric | Target | Query |
|---|---|---|
| Average resolution time | < 24 hours | `GET /api/support/dashboard/stats` |
| SLA compliance rate | ≥ 95% | `GET /api/support/reports/sla-compliance` |
| Open ticket count | — | Dashboard stats |
| SLA breaches | 0 | Dashboard stats |

### Alerts to Configure

- **SLA Breach** → Email to supervisor + SMS for CRITICAL/HIGH
- **Ticket Volume Spike** → 2x normal hourly rate
- **Unassigned Tickets** → Open > 1 hour without assignment
- **Officer Overload** → Single officer assigned > 20 open tickets

---

## Support

For questions or issues:
- **Technical Lead**: OVDS Development Team
- **Documentation**: `docs/srs/`
- **Issue Tracker**: GitHub Issues

---

**Deployment Status:** Ready for Production (after migration)  
**Last Updated:** December 4, 2026
