# Offline Verification Checklist

## 1. Environment & Mode Guards
- Confirm `OFFLINE_MOCK_MODE=true` or local fallback flags are set in `.env.local`.
- Confirm database URL points strictly to the local instance (`localhost` / `127.0.0.1`).
- Ensure no `npm install` or `npx` commands attempt remote registry downloads (use `--prefer-offline` or local `./node_modules/.bin/*`).

## 2. Backend & Retry Queue Verification (NestJS + Prisma)
- Generate Prisma client locally without engine downloads if cached: `npx prisma generate`
- Verify offline queue records transition cleanly: `PENDING` -> `RETRYING` -> `FAILED` (with `retryCount` and `nextRetryAt` updated).
- Confirm local mock handlers return valid signed/structured payloads matching production DTOs.

## 3. Frontend Offline Resilience (React)
- Verify UI components handle `navigator.onLine === false` or API timeout errors gracefully without blank screens.
- Confirm queued items display clear status badges (`Queued Offline`, `Pending Sync`, `Synced`) and allow manual retry triggers.

## 4. Fast Local Nx Checks
- Run only affected or targeted checks:
  - `npx nx typecheck backend`
  - `npx nx typecheck frontend`
  - `npx nx test backend --testPathPattern=retry`
