# OVDS Sidebar Refactor — Implementation Plan

## Objective
Split the conflated sidebar component into two distinct UI regions matching Ovds 3.0:
1. **QuickAccessSidebar** (56px rail) — Profile, Notifications, Search, New, Settings, Support, Favorites
2. **NavigationMenu** (260px panel) — Dashboard, Items, Sales, Purchases, HR & Payroll, Banking, Calendar, Reports, Apps

Remove all duplicate access points and align navigation structure with Ovds's 9-module layout.

---

## Step 1: Create QuickAccessSidebar Component (Rail)

**Files:**
- New: `apps/frontend/src/components/sidebar/QuickAccessSidebar.tsx`
- Modify: `apps/frontend/src/components/sidebar/index.tsx` (deprecate/remove rail logic)

**Scope:**
- Extract all rail logic from current `Sidebar` component (lines 417-665)
- Keep: Brand mark, Company avatar, Search (⌘K), New (Quick Create), Favorites, Profile, Notifications, Expand/Collapse, Settings, Help & Support
- Remove: Brand dropdown, Panel search bar, Panel footer settings, Panel footer company info
- Fly-over panels (ProfilePanel, NotificationsPanel, SupportPanel, QuickCreateMenu, CompanySwitcherPanel) remain attached to rail buttons

**Dependencies:** None (foundation step)

**Verification:**
- Rail renders at 56px with all 10 buttons
- Each button opens correct fly-over panel
- Collapse/expand toggles panel width
- No console errors

---

## Step 2: Create NavigationMenu Component (Panel)

**Files:**
- New: `apps/frontend/src/components/sidebar/NavigationMenu.tsx`
- Modify: `apps/frontend/src/components/sidebar/index.tsx` (deprecate/remove panel logic)

**Scope:**
- Extract all panel logic from current `Sidebar` component (lines 669-1082)
- Keep: Brand header (simplified, no dropdown), Search bar (if needed), Favorites section, Recent section, Navigation groups, Pin hint, Footer (company info only)
- Remove: Brand dropdown, Refresh nav button, Collapse all button, Settings shortcut in footer

**Dependencies:** Step 1

**Verification:**
- Panel renders at 260px when expanded, 0 when collapsed
- Navigation groups render correctly with consolidation
- Favorites/Recent sections work
- Search filters navigation items
- No console errors

---

## Step 3: Remove Duplicate Access Points

**Files:**
- `apps/frontend/src/components/sidebar/QuickAccessSidebar.tsx`
- `apps/frontend/src/components/sidebar/NavigationMenu.tsx`

**Changes:**
| Duplicate | Remove From | Keep In |
|-----------|-------------|---------|
| Company Switcher | NavigationMenu brand dropdown | QuickAccessSidebar company avatar |
| Search | NavigationMenu search bar | QuickAccessSidebar ⌘K button |
| Settings | NavigationMenu footer + ProfilePanel | QuickAccessSidebar rail button |
| Profile | NavigationMenu (none, but ProfilePanel accessible from panel) | QuickAccessSidebar rail button |
| Notifications | NavigationMenu (none, but NotificationsPanel accessible from panel) | QuickAccessSidebar rail button |
| Help & Support | NavigationMenu (none) | QuickAccessSidebar rail button |

**Dependencies:** Steps 1-2

**Verification:**
- Each function accessible exactly once
- No dead links or orphaned UI

---

## Step 4: Rename "Quick Create" → "New"

**Files:**
- `apps/frontend/src/components/sidebar/QuickAccessSidebar.tsx`
- `apps/frontend/src/components/sidebar/constants.ts` (QUICK_CREATE_ACTIONS)

**Changes:**
- Rail button label: "Quick Create" → "New"
- Tooltip: "Quick Create" → "New"
- QUICK_CREATE_ACTIONS array unchanged (internal)

**Dependencies:** Step 1

**Verification:**
- Rail button shows "New" label and tooltip

---

## Step 5: Add Calendar as Top-Level Navigation Group

**Files:**
- `apps/frontend/src/components/sidebar/constants.ts` (OVDS_NAV_PARENTS)
- `apps/backend/src/platform/navigation/static-nav-groups.ts` (STATIC_GROUPS)
- `apps/frontend/src/hooks/useEnrichedNavTree.ts` (if dynamic calendar module exists)

**Changes:**
- Add Calendar group between Banking and Reports in OVDS_NAV_PARENTS:
  ```ts
  { id: 'calendar', label: 'Calendar', icon: 'CALENDAR', childKeys: ['calendar'] }
  ```
- Add corresponding STATIC_GROUPS entry with calendar items (activities, recurring payments, etc.)

**Dependencies:** Steps 1-2

**Verification:**
- Calendar appears as 7th top-level group (after Banking, before Reports)
- Calendar items render and navigate correctly

---

## Step 6: Align OVDS_NAV_PARENTS with Ovds 9-Module Structure

**Files:**
- `apps/frontend/src/components/sidebar/constants.ts` (OVDS_NAV_PARENTS)

**Current (10 parents):**
```
1. dashboard
2. items (inventory + trade)
3. sales (sales + crm)
4. purchases
5. banking
6. accounting (accounting + tax_compliance + ovds)
7. hr_payroll
8. reports
9. modules (utility)
10. system_admin (utility)
```

**Target (9 parents + 2 utility):**
```
1. dashboard
2. items (inventory + trade)
3. sales (sales + crm)
4. purchases
5. banking
6. calendar          ← NEW
7. accounting (accounting + tax_compliance)
8. hr_payroll
9. reports
10. modules (utility)  → Apps
11. system_admin (utility) → Settings
```

**Note:** OvdsModule items should move to appropriate parent (likely Accounting or Modules), not stay merged in Accounting.

**Dependencies:** Step 5

**Verification:**
- OVDS_NAV_PARENTS has 11 entries (9 core + 2 utility)
- Consolidation in sidebar produces correct group structure
- No orphaned nav items

---

## Step 7: Move Quick-Access Items to Rail-Only

**Files:**
- `apps/frontend/src/components/sidebar/NavigationMenu.tsx`
- `apps/frontend/src/components/sidebar/QuickAccessSidebar.tsx`

**Changes:**
- NavigationMenu brand header: Remove dropdown, keep only brand mark + "OVDS" label
- NavigationMenu: Remove search bar (or keep as nav-filter only, not global search)
- NavigationMenu footer: Remove Settings button, keep only company info
- ProfilePanel: Remove "Help & Support" nav item (now in rail)
- ProfilePanel: Remove "Settings" nav items (now in rail)
- Ensure all quick-access functions only accessible via rail buttons

**Dependencies:** Steps 1-3

**Verification:**
- Clicking rail Profile → opens ProfilePanel fly-over
- Clicking rail Notifications → opens NotificationsPanel fly-over
- Clicking rail Settings → navigates to /settings
- Clicking rail Help & Support → opens SupportPanel fly-over
- Clicking rail Favorites → scrolls to favorites section in panel
- Panel has NO access to these functions

---

## Step 8: Update Backend STATIC_GROUPS

**Files:**
- `apps/backend/src/platform/navigation/static-nav-groups.ts`

**Changes:**
- Reorder STATIC_GROUPS to match new OVDS_NAV_PARENTS order
- Add Calendar group with appropriate items
- Ensure sectionKey values align with frontend allowedSectionsForRole
- Remove ovds_module items from Accounting group; place in Modules or appropriate parent

**Dependencies:** Step 6

**Verification:**
- Backend nav API returns groups in correct order
- Frontend consolidation matches backend structure
- RBAC filtering works per sectionKey

---

## Step 9: Integration & Validation

**Commands:**
```bash
# Type-check all apps
pnpm nx run-many --target=typecheck --all

# Lint all apps
pnpm nx run-many --target=lint --all

# Build Prisma client
pnpm nx run database:build

# Full build
pnpm nx run-many --target=build --all --parallel=8

# Run e2e if available
pnpm nx e2e backend
```

**Verification:**
- All typechecks pass
- All linting passes
- Build succeeds
- No duplicate controller registrations
- Sidebar renders correctly in all viewports

---

## Rollback Points

| Step | Rollback Strategy |
|------|-------------------|
| 1-2 | Git revert new component files; restore original index.tsx |
| 3 | Revert label changes in QuickAccessSidebar.tsx and constants.ts |
| 4 | Remove Calendar group from OVDS_NAV_PARENTS and STATIC_GROUPS |
| 5 | Restore original OVDS_NAV_PARENTS array |
| 6 | Move quick-access items back to NavigationMenu; revert ProfilePanel |
| 7 | Restore original STATIC_GROUPS order and content |
| 8 | Full git revert to pre-refactor commit |

---

## Effort Estimates

| Step | Effort | Risk |
|------|--------|------|
| 1 | 2-3 hours | Low |
| 2 | 2-3 hours | Low |
| 3 | 30 min | Low |
| 4 | 1-2 hours | Medium (backend + frontend sync) |
| 5 | 1-2 hours | Medium |
| 6 | 1-2 hours | Low |
| 7 | 1-2 hours | Medium (RBAC sectionKey alignment) |
| 8 | 30 min | Low |
| **Total** | **9-15 hours** | **Medium** |

---

## Success Criteria

1. ✅ Two distinct components: QuickAccessSidebar (rail) + NavigationMenu (panel)
2. ✅ Zero duplicate access points for: Company Switcher, Search, Settings, Profile, Notifications, Help & Support, Favorites
3. ✅ "New" label replaces "Quick Create"
4. ✅ Calendar appears as 7th top-level navigation group
5. ✅ Navigation structure matches Ovds's 9-module layout (9 core + 2 utility)
6. ✅ All typecheck, lint, build pass
7. ✅ No visual regressions in desktop/mobile viewports
8. ✅ RBAC filtering works correctly per sectionKey