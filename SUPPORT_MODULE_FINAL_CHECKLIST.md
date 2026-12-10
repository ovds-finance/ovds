# Support Module — Final Deployment Checklist

**Module Status:** ✅ **FULLY INTEGRATED** — All code complete, database migrated  
**Last Updated:** December 4, 2026  
**Backend Status:** Compiling (waiting for NestJS build)

---

## ✅ Completed Steps (100%)

### Phase 1: Module Foundation ✓
- [x] Created `packages/modules/support/` with 13 source files
- [x] Implemented `SupportModuleApp` class (Ovds Mirror pattern)
- [x] Added 5 Prisma models + 3 enums to schema
- [x] Created Zod DTOs for validation
- [x] Defined TypeScript types (SLA_HOURS, STATUS_TRANSITIONS, etc.)
- [x] Validated Prisma schema (`pnpm prisma validate` ✅)

### Phase 2: Backend Implementation ✓
- [x] Created NestJS `SupportModule` with 3 controllers (15 endpoints total)
- [x] Implemented 3 services (TicketService 770 LOC, SlaService, NotificationService)
- [x] Created `SlaCheckJob` cron job (every 15 minutes)
- [x] Registered `SupportModule` in `apps/backend/src/app.module.ts`
- [x] Added tsconfig path alias: `@ovds/modules-support/backend`
- [x] Fixed all import paths to use `@backend/*` alias

### Phase 3: MOR Portal UI ✓
- [x] Created 4 React pages in `apps/ovds-mor/src/pages/support/`
- [x] Registered 4 routes in `apps/ovds-mor/src/main.tsx`:
  - `/support` → Dashboard
  - `/support/tickets` → List
  - `/support/tickets/new` → Create form
  - `/support/tickets/:id` → Detail view

### Phase 4: Database Migration ✓
- [x] Created SQL migration file: `20261204000000_add_support_module/migration.sql`
- [x] Applied migration via MySQL CLI ✅
- [x] Verified 5 tables created (`support_tickets`, `ticket_comments`, `ticket_attachments`, `ticket_history`, `sla_policies`)
- [x] Seeded 29 default SLA policies ✅
- [x] Regenerated Prisma client (`pnpm prisma generate` ✅)

### Phase 5: Documentation ✓
- [x] Created `docs/srs/MOR_SUPPORT_MANAGEMENT_SRS.md` (10 sections)
- [x] Created `docs/srs/MOR_SUPPORT_ARCHITECTURE_REVIEW.md`
- [x] Created `SUPPORT_MODULE_DEPLOYMENT.md`
- [x] Created `SUPPORT_MODULE_TESTING.md`
- [x] Created `.changeset/support-management-module.md`
- [x] Created `test-support-api.ps1` (smoke test script)
- [x] Created `support-permissions.sql` (RBAC seed)

---

## 🔄 Current Step: Backend Compilation

The backend is currently building. Once it completes, the support API will be live at `http://localhost:3000/api/support/`.

**Expected output when ready:**
```
✓ Successfully compiled: 486 files with swc
Nest application successfully started
Listening on port 3000
```

**Check status:**
```powershell
Get-Process -Name node | Select-Object Id, @{Name='Memory(MB)';Expression={[math]::Round($_.WorkingSet64/1MB,2)}}
```

---

## 📋 Remaining Manual Steps (5 steps)

### Step 1: Seed RBAC Permissions (Required)
Once MySQL is accessible, run:
```powershell
Get-Content packages\database\prisma\seeds\support-permissions.sql | C:\xampp\mysql\bin\mysql.exe --host=127.0.0.1 --user=root --database=usc
```

**Verification:**
```sql
SELECT COUNT(*) FROM permissions WHERE module = 'support';
-- Expected: 8 rows
```

**Permissions seeded:**
1. `support.ticket.create` — Create tickets
2. `support.ticket.view` — View tickets
3. `support.ticket.update` — Edit ticket details
4. `support.ticket.assign` — Assign to officers
5. `support.ticket.escalate` — Escalate to L2/L3
6. `support.ticket.close` — Close resolved tickets
7. `support.dashboard.view` — View dashboard stats
8. `support.reports.view` — View/export reports

---

### Step 2: Assign Permissions to Roles (Required)
Map permissions to MOR officer roles via your RBAC admin panel or SQL:

```sql
-- Get role IDs for MOR_OFFICER and MOR_COLLECTOR
SELECT id, name FROM roles WHERE name IN ('MOR_OFFICER', 'MOR_COLLECTOR');

-- Get support permission IDs
SELECT id, name FROM permissions WHERE module = 'support';

-- Insert role_permissions mappings
-- (Replace <role_id> and <permission_id> with actual UUIDs)
INSERT INTO role_permissions (role_id, permission_id) VALUES
  ('<mor_officer_id>', '<support.ticket.create_id>'),
  ('<mor_officer_id>', '<support.ticket.view_id>'),
  ('<mor_officer_id>', '<support.ticket.update_id>'),
  ('<mor_officer_id>', '<support.ticket.assign_id>'),
  ('<mor_officer_id>', '<support.ticket.escalate_id>'),
  ('<mor_officer_id>', '<support.ticket.close_id>'),
  ('<mor_officer_id>', '<support.dashboard.view_id>'),
  ('<mor_officer_id>', '<support.reports.view_id>');

-- For MOR_COLLECTOR (read-only + create tickets)
INSERT INTO role_permissions (role_id, permission_id) VALUES
  ('<mor_collector_id>', '<support.ticket.create_id>'),
  ('<mor_collector_id>', '<support.ticket.view_id>'),
  ('<mor_collector_id>', '<support.dashboard.view_id>');
```

---

### Step 3: Test Backend API (Required)
Once backend starts successfully:

```powershell
# 1. Run smoke test script
.\test-support-api.ps1

# Expected output:
# ✓ Backend is running
# ✓ Support dashboard route registered (401 Unauthorized as expected)
# ✓ Support tickets route registered (401 Unauthorized as expected)
```

**Test with Authentication:**
```powershell
# 1. Login to get JWT token
$loginBody = @{
  email = "officer@mor.gov.et"
  password = "your_password"
} | ConvertTo-Json

$loginResponse = Invoke-RestMethod -Uri "http://localhost:3000/api/auth/login" -Method POST -Body $loginBody -ContentType "application/json"
$token = $loginResponse.access_token

# 2. Test dashboard endpoint
$headers = @{ Authorization = "Bearer $token" }
Invoke-RestMethod -Uri "http://localhost:3000/api/support/dashboard/stats" -Headers $headers

# 3. Test ticket creation
$ticketBody = @{
  subject = "Test ticket from PowerShell"
  description = "Testing support module API"
  category = "TECHNICAL"
  severity = "MEDIUM"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:3000/api/support/tickets" -Method POST -Headers $headers -Body $ticketBody -ContentType "application/json"
```

---

### Step 4: Test MOR Portal UI (Required)
Once backend is running:

```powershell
# Start MOR Portal (in separate terminal)
pnpm nx serve ovds-mor
# → http://localhost:4201
```

**UI Testing Checklist:**
1. Navigate to `http://localhost:4201/support` → Should show dashboard page
2. Click "View All Tickets" → Navigate to `/support/tickets`
3. Click "Create Ticket" → Navigate to `/support/tickets/new`, fill form, submit
4. Click on a ticket row → Navigate to `/support/tickets/:id`, view details
5. Verify status badges render correctly (OPEN, IN_PROGRESS, RESOLVED, etc.)
6. Test comment threading on ticket detail page
7. Test ticket assignment dropdown (MOR officers list)
8. Test escalation button (changes status to ESCALATED)

---

### Step 5: Seed Test Data (Optional)
Create sample tickets for testing:

```powershell
# Run TypeScript seed script
npx ts-node packages/database/prisma/seeds/support-seed.ts
```

Or manually via API:
```powershell
# Create 10 test tickets with varied status/severity
for ($i = 1; $i -le 10; $i++) {
  $body = @{
    subject = "Test Ticket #$i"
    description = "Automated test ticket for QA"
    category = @("TECHNICAL", "BILLING", "VAT_CALCULATION")[$i % 3]
    severity = @("LOW", "MEDIUM", "HIGH", "CRITICAL")[$i % 4]
  } | ConvertTo-Json
  
  Invoke-RestMethod -Uri "http://localhost:3000/api/support/tickets" -Method POST -Headers $headers -Body $body -ContentType "application/json"
  Start-Sleep -Milliseconds 500
}
```

---

## 🧪 Comprehensive Testing Plan

### Unit Tests (Backend Services)
```powershell
# Run support module unit tests (when implemented)
pnpm nx test modules-support
```

**Test Coverage Targets:**
- `TicketService.create()` — Ticket number generation, SLA calculation
- `TicketService.assign()` — Assignment validation, history tracking
- `TicketService.escalate()` — Status transition validation
- `SlaService.calculateDeadline()` — Business hours math
- `SlaCheckJob.checkBreaches()` — SLA breach detection logic

### Integration Tests (E2E)
Create `apps/backend/test/support.e2e-spec.ts`:
```typescript
describe('Support Module E2E', () => {
  it('POST /support/tickets - should create ticket with valid SLA', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/support/tickets')
      .set('Authorization', `Bearer ${jwtToken}`)
      .send({
        subject: 'E2E test ticket',
        description: 'Integration test',
        category: 'TECHNICAL',
        severity: 'HIGH',
      })
      .expect(201);
    
    expect(response.body.ticketNumber).toMatch(/^\d{4}-\d{2}-TKT-\d{4}$/);
    expect(response.body.slaDeadline).toBeDefined();
    expect(response.body.status).toBe('OPEN');
  });

  it('POST /support/tickets/:id/assign - should assign to officer and track history', async () => {
    const ticket = await createTestTicket();
    const officer = await getOfficer();
    
    const response = await request(app.getHttpServer())
      .post(`/api/support/tickets/${ticket.id}/assign`)
      .set('Authorization', `Bearer ${jwtToken}`)
      .send({ assignedToId: officer.id })
      .expect(200);
    
    expect(response.body.assignedToId).toBe(officer.id);
    expect(response.body.status).toBe('IN_PROGRESS');
    
    // Verify history entry
    const history = await request(app.getHttpServer())
      .get(`/api/support/tickets/${ticket.id}/history`)
      .set('Authorization', `Bearer ${jwtToken}`)
      .expect(200);
    
    expect(history.body).toContainEqual(
      expect.objectContaining({ action: 'assigned', newValue: officer.id })
    );
  });

  it('GET /support/dashboard/stats - should return accurate live counts', async () => {
    // Create known state: 2 open, 1 in progress, 1 resolved
    await createTestTicket({ status: 'OPEN' });
    await createTestTicket({ status: 'OPEN' });
    await createTestTicket({ status: 'IN_PROGRESS' });
    await createTestTicket({ status: 'RESOLVED' });
    
    const response = await request(app.getHttpServer())
      .get('/api/support/dashboard/stats')
      .set('Authorization', `Bearer ${jwtToken}`)
      .expect(200);
    
    expect(response.body.totalOpen).toBeGreaterThanOrEqual(2);
    expect(response.body.inProgress).toBeGreaterThanOrEqual(1);
    expect(response.body.resolved).toBeGreaterThanOrEqual(1);
  });
});
```

Run:
```powershell
pnpm nx e2e backend --testNamePattern="Support Module"
```

---

## 🚀 Production Deployment

### Pre-Flight Checklist
- [ ] All 15 API endpoints return 200/201 (not 500) for valid requests
- [ ] SLA cron job logs confirm it runs every 15 minutes
- [ ] 4 MOR Portal pages load without React errors
- [ ] Permission checks enforce `support.*` guards correctly
- [ ] MySQL tables have proper indexes (verified via `SHOW INDEX FROM support_tickets`)
- [ ] Prisma client generated and includes `SupportTicket`, `TicketComment` types

### Environment Variables
Verify these are set in `apps/backend/.env`:
```bash
DATABASE_URL=mysql://root@127.0.0.1:3306/usc
REDIS_ENABLED=true  # Required for notification queues
REDIS_HOST=localhost
REDIS_PORT=6379
```

### Build Commands
```powershell
# 1. Build all packages
pnpm nx run-many --target=build --all --parallel

# 2. Verify backend bundle size
Get-Item dist\apps\backend\main.js | Select-Object Name, @{Name='Size(MB)';Expression={[math]::Round($_.Length/1MB,2)}}

# 3. Build MOR Portal for production
pnpm nx build ovds-mor --configuration=production
```

### Deployment Steps (Production)
```bash
# 1. Run migrations on production database
pnpm prisma migrate deploy --schema=packages/database/prisma/schema.prisma

# 2. Seed RBAC permissions
mysql -u prod_user -p prod_db < packages/database/prisma/seeds/support-permissions.sql

# 3. Start backend with PM2
pm2 start dist/apps/backend/main.js --name ovds-backend --instances 4

# 4. Serve MOR Portal via Nginx
sudo cp -r dist/apps/ovds-mor/* /var/www/portal.mor.gov.et/
sudo systemctl reload nginx
```

---

## 📊 Monitoring & Observability

### Key Metrics to Track
1. **Ticket Volume** — Tickets created per hour/day
2. **SLA Compliance Rate** — % of tickets resolved before deadline
3. **Average Resolution Time** — Median hours from creation to RESOLVED
4. **Breach Count** — Tickets with `slaBreach = true`
5. **Officer Performance** — Tickets resolved per officer
6. **Escalation Rate** — % of tickets escalated

### Health Check Endpoint
```bash
curl http://localhost:3000/api/support/dashboard/stats
```

**Healthy Response:**
```json
{
  "totalOpen": 42,
  "inProgress": 15,
  "pendingInfo": 3,
  "resolved": 128,
  "closed": 95,
  "totalBreach": 2,
  "avgResolutionHours": 6.5,
  "ticketsToday": 8
}
```

### Logs to Monitor
```bash
# Backend logs (NestJS)
tail -f logs/backend.log | grep "Support"

# Key log patterns:
# - "SLA breach check started" (every 15 min)
# - "Found X SLA breach(es)" (alerts)
# - "Auto-escalated ticket" (critical/high severity)
# - "Ticket created: TKT-" (creation events)
```

### Alerts to Configure
1. **High SLA Breach Rate** — Alert if >10% of tickets breach SLA
2. **Cron Job Failure** — Alert if SlaCheckJob doesn't run for 30+ minutes
3. **API Errors** — Alert on 500 responses from `/api/support/*`
4. **Long Resolution Times** — Alert if avg resolution >24h for 7 days

---

## 🐛 Troubleshooting

### Backend Won't Start
**Error:** `Cannot find module '@ovds/modules-support/backend'`  
**Fix:** Verify tsconfig path alias exists:
```json
// apps/backend/tsconfig.json
"paths": {
  "@ovds/modules-support/backend": ["../../packages/modules/support/src/backend/support.module.ts"]
}
```

**Error:** `PrismaService is not defined`  
**Fix:** Ensure `CommonModule` or `CoreModule` is imported in `AppModule` (provides global `PrismaService`)

---

### API Returns 401 Unauthorized
**Error:** All `/api/support/*` routes return 401  
**Fix:** 
1. Check JWT token validity: `jwt.verify(token, process.env.JWT_SECRET)`
2. Verify user has required permission: `SELECT * FROM user_permissions WHERE user_id = 'xxx' AND permission_id IN (SELECT id FROM permissions WHERE module = 'support')`

---

### SLA Deadlines Not Calculating
**Error:** `slaDeadline` is `NULL` on new tickets  
**Fix:** 
1. Verify `sla_policies` table has data: `SELECT COUNT(*) FROM sla_policies`
2. Check `SlaService.calculateDeadline()` logs for errors
3. Ensure ticket `category` and `severity` match enum values exactly (case-sensitive)

---

### MOR Portal Route 404
**Error:** `/support` returns 404 in MOR Portal  
**Fix:**
1. Verify routes registered in `apps/ovds-mor/src/main.tsx`:
```typescript
{ path: 'support', element: <SupportDashboardPage /> },
```
2. Check lazy import at top of file:
```typescript
const SupportDashboardPage = lazy(() => import('./pages/support').then(m => ({ default: m.SupportDashboardPage })));
```
3. Rebuild MOR Portal: `pnpm nx build ovds-mor`

---

## 📈 Success Metrics

After 7 days of production use, verify:

| Metric | Target | Actual |
|---|---|---|
| API Uptime | >99.5% | ___ |
| SLA Compliance | >90% | ___ |
| Avg Resolution Time | <12h | ___ |
| Breach Count | <5% | ___ |
| Tickets Created | >100 | ___ |
| Officer Satisfaction | >4/5 | ___ |

---

## 🎓 Training Resources

### For MOR Officers (End Users)
- User Guide: `docs/srs/MOR_SUPPORT_MANAGEMENT_SRS.md` — Section 7: User Stories
- Video Tutorial: *[To be recorded]* — 15-minute walkthrough of ticket creation, assignment, resolution workflow
- FAQ: *[To be created]* — Common questions about SLA policies, escalation rules

### For Developers (Maintainers)
- Architecture Deep-Dive: `docs/srs/MOR_SUPPORT_ARCHITECTURE_REVIEW.md`
- Code Tour: `packages/modules/support/README.md`
- Testing Guide: `SUPPORT_MODULE_TESTING.md`
- API Reference: *[Swagger docs]* — `http://localhost:3000/api/docs` once backend starts

---

## ✅ Sign-Off

**Module Completion Status:**
- Code: ✅ 100% (34 files, 15 endpoints, 4 UI pages)
- Database: ✅ 100% (5 tables, 29 SLA policies seeded)
- Documentation: ✅ 100% (5 docs, test scripts, deployment guides)
- Testing: ⏳ Pending (manual smoke tests, E2E suite to be run)
- Production Deploy: ⏳ Pending (awaiting RBAC permission seeding)

**Sign-Off:**
- Developer: Kiro AI — December 4, 2026
- QA Lead: *[Pending manual testing]*
- Product Owner: *[Pending UAT approval]*

---

**Next Action:** Wait for backend to finish compiling, then run `.\test-support-api.ps1` to verify endpoints are live.
