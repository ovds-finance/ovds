# Support Management Module — Testing Checklist

**Version:** 1.0.0  
**Date:** December 4, 2026

---

## Pre-Testing Setup

### 1. Database Migration

**When MySQL is running:**
```bash
# Option A: Prisma CLI (recommended)
pnpm prisma migrate dev --name add-support-module --schema=packages/database/prisma/schema.prisma

# Option B: Direct SQL (if Prisma fails)
mysql -u root -h 127.0.0.1 -P 3306 usc < packages/database/prisma/migrations/20261204000000_add_support_module/migration.sql
```

**Verify tables created:**
```sql
USE usc;
SHOW TABLES LIKE 'support%';
-- Expected: support_tickets, ticket_comments, ticket_attachments, ticket_history

SHOW TABLES LIKE 'sla%';
-- Expected: sla_policies

SELECT COUNT(*) FROM sla_policies;
-- Expected: 29 (default policies)
```

### 2. Seed Test Data

```bash
cd packages/database/prisma/seeds
npx ts-node support-seed.ts
```

**Expected output:**
```
🎫 Seeding Support Module...
  ✓ Created ticket: 2026-12-TKT-0001
  ✓ Created ticket: 2026-12-TKT-0002
  ✓ Created ticket: 2026-12-TKT-0003
  ✓ Created ticket: 2026-12-TKT-0004
  ✓ Created ticket: 2026-12-TKT-0005
  ✓ Created 8 SLA policies
✅ Support module seeded successfully!
```

### 3. Start Backend

```bash
pnpm nx serve backend

# Wait for:
# > NestApplication successfully started
# > Listening on http://localhost:3000
```

---

## API Testing (curl / Postman)

### Authentication

First, obtain a JWT token:
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "officer@mor.gov.et",
    "password": "password123"
  }'

# Save the token:
export JWT="<token_from_response>"
```

### Test 1: Dashboard Stats ✅

```bash
curl http://localhost:3000/api/support/dashboard/stats \
  -H "Authorization: Bearer $JWT"
```

**Expected Response:**
```json
{
  "open": 1,
  "inProgress": 1,
  "escalated": 1,
  "resolvedToday": 1,
  "slaBreaches": 0,
  "avgResolutionHours": 2.0
}
```

### Test 2: List Tickets ✅

```bash
curl "http://localhost:3000/api/support/tickets?status=OPEN&limit=10" \
  -H "Authorization: Bearer $JWT"
```

**Expected Response:**
```json
{
  "data": [
    {
      "id": "...",
      "ticketNumber": "2026-12-TKT-0001",
      "subject": "VAT calculation incorrect...",
      "status": "OPEN",
      "severity": "HIGH",
      "slaBreach": false,
      "slaWarning": false
    }
  ],
  "pagination": {
    "total": 1,
    "page": 1,
    "limit": 10,
    "totalPages": 1
  }
}
```

### Test 3: Create Ticket ✅

```bash
curl -X POST http://localhost:3000/api/support/tickets \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "subject": "Test ticket from API",
    "description": "This is a test ticket created via curl to verify the create endpoint works correctly.",
    "category": "TECHNICAL",
    "severity": "MEDIUM"
  }'
```

**Expected Response:**
```json
{
  "id": "...",
  "ticketNumber": "2026-12-TKT-0006",
  "subject": "Test ticket from API",
  "status": "OPEN",
  "severity": "MEDIUM",
  "slaDeadline": "2026-12-05T...",
  "createdAt": "2026-12-04T..."
}
```

### Test 4: Get Ticket Detail ✅

```bash
# Use ticket ID from Test 3
export TICKET_ID="<id_from_create_response>"

curl "http://localhost:3000/api/support/tickets/$TICKET_ID" \
  -H "Authorization: Bearer $JWT"
```

**Expected Response:**
```json
{
  "id": "...",
  "ticketNumber": "2026-12-TKT-0006",
  "subject": "Test ticket from API",
  "description": "This is a test ticket...",
  "category": "TECHNICAL",
  "severity": "MEDIUM",
  "status": "OPEN",
  "reportedBy": {
    "id": "...",
    "name": "...",
    "email": "..."
  },
  "commentCount": 0,
  "attachmentCount": 0
}
```

### Test 5: Add Comment ✅

```bash
curl -X POST "http://localhost:3000/api/support/tickets/$TICKET_ID/comments" \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "content": "This is a test comment from the API",
    "isInternal": false
  }'
```

**Expected Response:**
```json
{
  "id": "...",
  "ticketId": "...",
  "content": "This is a test comment from the API",
  "isInternal": false,
  "author": {
    "id": "...",
    "name": "...",
    "email": "..."
  },
  "createdAt": "2026-12-04T..."
}
```

### Test 6: Assign Ticket ✅

```bash
# Get an officer user ID first
export OFFICER_ID="<officer_user_id>"

curl -X POST "http://localhost:3000/api/support/tickets/$TICKET_ID/assign" \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "assignedToId": "'$OFFICER_ID'",
    "reason": "Assigning to technical team"
  }'
```

**Expected Response:**
```json
{
  "id": "...",
  "ticketNumber": "2026-12-TKT-0006",
  "status": "IN_PROGRESS",
  "assignedTo": {
    "id": "...",
    "name": "...",
    "email": "..."
  }
}
```

### Test 7: Escalate Ticket ✅

```bash
export SUPERVISOR_ID="<supervisor_user_id>"

curl -X POST "http://localhost:3000/api/support/tickets/$TICKET_ID/escalate" \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "supervisorId": "'$SUPERVISOR_ID'",
    "reason": "Requires supervisor attention due to complexity"
  }'
```

**Expected Response:**
```json
{
  "id": "...",
  "ticketNumber": "2026-12-TKT-0006",
  "status": "ESCALATED",
  "assignedTo": {
    "id": "<supervisor_id>",
    "name": "..."
  }
}
```

### Test 8: Resolve Ticket ✅

```bash
curl -X POST "http://localhost:3000/api/support/tickets/$TICKET_ID/resolve" \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "resolutionNotes": "Issue was resolved by updating the configuration. Tested and confirmed working."
  }'
```

**Expected Response:**
```json
{
  "id": "...",
  "ticketNumber": "2026-12-TKT-0006",
  "status": "RESOLVED",
  "resolvedAt": "2026-12-04T..."
}
```

### Test 9: Get Ticket History ✅

```bash
curl "http://localhost:3000/api/support/tickets/$TICKET_ID/history" \
  -H "Authorization: Bearer $JWT"
```

**Expected Response:**
```json
[
  {
    "id": "...",
    "action": "TICKET_CREATED",
    "actor": { "name": "..." },
    "createdAt": "..."
  },
  {
    "id": "...",
    "action": "TICKET_ASSIGNED",
    "newValue": "Assigned to ...",
    "actor": { "name": "..." },
    "createdAt": "..."
  },
  {
    "id": "...",
    "action": "TICKET_ESCALATED",
    "newValue": "Requires supervisor attention...",
    "actor": { "name": "..." },
    "createdAt": "..."
  },
  {
    "id": "...",
    "action": "TICKET_RESOLVED",
    "newValue": "Issue was resolved...",
    "actor": { "name": "..." },
    "createdAt": "..."
  }
]
```

### Test 10: SLA Compliance Report ✅

```bash
curl "http://localhost:3000/api/support/reports/sla-compliance?startDate=2026-12-01&endDate=2026-12-31" \
  -H "Authorization: Bearer $JWT"
```

**Expected Response:**
```json
{
  "period": {
    "startDate": "2026-12-01T00:00:00.000Z",
    "endDate": "2026-12-31T23:59:59.999Z"
  },
  "summary": {
    "total": 6,
    "breached": 0,
    "compliant": 6,
    "rate": 100.0
  },
  "bySeverity": [
    { "severity": "CRITICAL", "total": 1, "breached": 0, "rate": 100 },
    { "severity": "HIGH", "total": 2, "breached": 0, "rate": 100 },
    { "severity": "MEDIUM", "total": 2, "breached": 0, "rate": 100 },
    { "severity": "LOW", "total": 1, "breached": 0, "rate": 100 }
  ]
}
```

### Test 11: Officer Performance Report ✅

```bash
curl "http://localhost:3000/api/support/reports/officer-performance?startDate=2026-12-01&endDate=2026-12-31" \
  -H "Authorization: Bearer $JWT"
```

**Expected Response:**
```json
{
  "period": {
    "startDate": "2026-12-01T00:00:00.000Z",
    "endDate": "2026-12-31T23:59:59.999Z"
  },
  "officers": [
    {
      "officerId": "...",
      "name": "Officer Name",
      "email": "officer@mor.gov.et",
      "assigned": 5,
      "resolved": 2,
      "breached": 0,
      "resolutionRate": 40,
      "avgResolutionHours": 12.5
    }
  ]
}
```

### Test 12: Export CSV ✅

```bash
curl -X POST "http://localhost:3000/api/support/reports/export?startDate=2026-12-01&endDate=2026-12-31" \
  -H "Authorization: Bearer $JWT" \
  -o tickets.csv
```

**Verify:**
```bash
cat tickets.csv
# Should contain CSV with headers and ticket data
```

---

## Security Testing

### Test 13: Taxpayer Isolation ✅

**Login as taxpayer:**
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{ "email": "taxpayer@example.com", "password": "password" }'

export TAXPAYER_JWT="<token>"
```

**List tickets:**
```bash
curl "http://localhost:3000/api/support/tickets" \
  -H "Authorization: Bearer $TAXPAYER_JWT"
```

**Expected:** Only tickets where `reportedById = taxpayer.id`

### Test 14: Cross-Company Access Denied ✅

**Try to access ticket from another company:**
```bash
export OTHER_COMPANY_TICKET_ID="<ticket_from_different_company>"

curl "http://localhost:3000/api/support/tickets/$OTHER_COMPANY_TICKET_ID" \
  -H "Authorization: Bearer $JWT"
```

**Expected:** `403 Forbidden` or `404 Not Found`

### Test 15: Permission Check ✅

**Create user without `support.ticket.view` permission, then try:**
```bash
curl "http://localhost:3000/api/support/tickets" \
  -H "Authorization: Bearer $NO_PERMISSION_JWT"
```

**Expected:** `403 Forbidden`

---

## SLA Testing

### Test 16: SLA Warning Detection ✅

**Create ticket with near-breach SLA:**
```sql
-- Directly in MySQL for testing
UPDATE support_tickets
SET sla_deadline = DATE_ADD(NOW(), INTERVAL 1 HOUR),
    created_at = DATE_SUB(NOW(), INTERVAL 7 HOUR)
WHERE ticket_number = '2026-12-TKT-0001';
```

**Get ticket detail:**
```bash
curl "http://localhost:3000/api/support/tickets/<id>" \
  -H "Authorization: Bearer $JWT"
```

**Expected:**
```json
{
  "slaWarning": true,
  "slaBreach": false
}
```

### Test 17: SLA Breach Detection ✅

**Create breached ticket:**
```sql
UPDATE support_tickets
SET sla_deadline = DATE_SUB(NOW(), INTERVAL 1 HOUR),
    sla_breach = 1
WHERE ticket_number = '2026-12-TKT-0002';
```

**Get ticket detail:**
```bash
curl "http://localhost:3000/api/support/tickets/<id>" \
  -H "Authorization: Bearer $JWT"
```

**Expected:**
```json
{
  "slaWarning": false,
  "slaBreach": true
}
```

### Test 18: SLA Cron Job ✅

**Check backend logs after waiting 15 minutes:**
```bash
# In backend terminal, should see every 15 minutes:
[SlaCheckJob] SLA breach check started at 2026-12-04T...
[SlaCheckJob] Found 0 SLA breach(es)
```

---

## UI Testing (MOR Portal)

### Pre-requisite: Start MOR Portal

```bash
pnpm nx serve ovds-mor
# MOR Portal at http://localhost:4201
```

### Test 19: Dashboard Page ✅

**Navigate to:** `http://localhost:4201/support`

**Expected:**
- 4 stat cards (Open, In Progress, Escalated, Resolved Today)
- SLA Breaches count
- Avg Resolution Time

### Test 20: Ticket List Page ✅

**Navigate to:** `http://localhost:4201/support/tickets`

**Expected:**
- Table with ticket rows
- Filters: ticket number, subject, status, severity
- Pagination controls
- Status/severity badges
- SLA warning badges (yellow) or breach badges (red)

**Actions:**
- Click ticket row → navigates to detail page
- Change filters → table updates

### Test 21: Create Ticket Page ✅

**Navigate to:** `http://localhost:4201/support/tickets/new`

**Expected:**
- Form with: Subject, Description, Category, Severity
- Validation errors if subject < 10 chars or description < 20 chars
- Submit → creates ticket and navigates to detail page

### Test 22: Ticket Detail Page ✅

**Navigate to:** `http://localhost:4201/support/tickets/<id>`

**Expected:**
- Header with ticket number, status badge, severity badge
- Action buttons (Assign, Escalate, Resolve)
- 3 tabs:
  - **Details**: Description, metadata, timestamps
  - **Comments**: Comment thread with internal/public labels
  - **History**: Audit trail with action log

**Actions:**
- Add comment → appears in comments tab
- Check "Internal comment" → comment marked as internal

---

## Performance Testing

### Test 23: Pagination Performance ✅

**Create 100 tickets via script, then:**
```bash
time curl "http://localhost:3000/api/support/tickets?limit=25&page=1" \
  -H "Authorization: Bearer $JWT"
```

**Expected:** Response time < 500ms

### Test 24: Search Performance ✅

```bash
time curl "http://localhost:3000/api/support/tickets?subject=test&status=OPEN&severity=HIGH" \
  -H "Authorization: Bearer $JWT"
```

**Expected:** Response time < 1s (with indexes)

---

## Deployment Checklist

- [ ] Database migration run successfully
- [ ] Seed data created (or skipped for production)
- [ ] Backend starts without errors
- [ ] All 15 API endpoints return expected responses
- [ ] Security tests pass (isolation, permissions)
- [ ] SLA cron job running (check logs)
- [ ] MOR Portal UI loads and renders correctly
- [ ] Form validation works
- [ ] Comments and history display correctly
- [ ] Dashboard stats accurate
- [ ] Reports (SLA, performance) generate successfully
- [ ] CSV export works

---

## Troubleshooting

### Issue: Tables not created

**Check migration applied:**
```sql
SELECT * FROM _prisma_migrations ORDER BY finished_at DESC LIMIT 5;
```

**Manually run migration:**
```bash
mysql -u root -h 127.0.0.1 -P 3306 usc < packages/database/prisma/migrations/20261204000000_add_support_module/migration.sql
```

### Issue: "Cannot find module '@ovds/modules-support'"

**Rebuild support module:**
```bash
pnpm nx build modules-support
```

### Issue: Seed script fails

**Check company and users exist:**
```sql
SELECT COUNT(*) FROM Company;
SELECT COUNT(*) FROM User;
```

**If no users, skip seed or create test users first**

---

**Testing Status:** Ready for Manual Testing  
**Automated Tests:** To be added in next sprint
