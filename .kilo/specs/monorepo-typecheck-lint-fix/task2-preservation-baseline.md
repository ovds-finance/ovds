# Task 2 — Preservation Baseline (Pre-Fix)

Captured on unfixed code. All commands run from `C:\xampp\htdocs\ovds\`.

---

## Command 1 — Portal typecheck

```
npx nx typecheck portal
```

**Exit code:** 0  
**Result:** ✅ PASS  
**Output summary:** `nx run portal:typecheck` succeeded (with 5/6 tasks read from cache).  
All dependent projects also passed. Runtime: ~1 minute (cached).

---

## Command 2 — MoR typecheck

```
npx nx typecheck ovds-mor
```

**Exit code:** 0  
**Result:** ✅ PASS  
**Output summary:** `nx run ovds-mor:typecheck` succeeded (with 5/6 tasks read from cache).  
All dependent projects also passed. Runtime: ~13 seconds (cached).

---

## Command 3 — Shared / Database / Contracts builds

```
npx nx run-many --target=build --projects=shared,database,contracts --parallel=4
```

**Exit code:** 0  
**Result:** ✅ PASS  
**Output summary:** All 4 tasks (shared, dto [dependency], database, contracts) succeeded from cache.  
`nx run shared:build` ✓  
`nx run dto:build` ✓  
`nx run database:build` ✓  
`nx run contracts:build` ✓

---

## Summary

| Command | Exit Code | Result |
|---------|-----------|--------|
| `npx nx typecheck portal` | 0 | ✅ PASS |
| `npx nx typecheck ovds-mor` | 0 | ✅ PASS |
| `npx nx run-many --target=build --projects=shared,database,contracts` | 0 | ✅ PASS |

**Baseline confirmed.** All three preservation checks pass on the unfixed codebase.
The fix implementation (Task 3) must not regress any of these.

**Preservation invariant (Property 2):**
> After applying all fixes from Task 3, re-running these exact commands MUST still exit 0
> with zero diagnostic errors. Any regression is a failed fix.
