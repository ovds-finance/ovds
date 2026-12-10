/**
 * Re-exported from the shared auth core so existing import sites keep working.
 *
 * The authoritative implementation now lives in
 * `packages/shared-domains/infra/src/guards/roles.guard.ts` so every NestJS
 * application in the workspace shares one implementation. Do not re-implement
 * role checks here.
 */
export {
  ROLES_KEY,
  Roles,
  RolesGuard,
  extractUserRoles,
} from '@ovds/shared-domains-infra';
export type { RolesRequestUser } from '@ovds/shared-domains-infra';
