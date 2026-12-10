/**
 * Re-exported from the shared auth core so existing import sites keep working.
 *
 * The authoritative implementation now lives in
 * `packages/shared-domains/infra/src/guards/roles.guard.ts`. `ROLES_KEY` is
 * kept re-exported here because the NestJS `Reflector` metadata key and the
 * `@Roles()` decorator must resolve to the same string.
 */
export { ROLES_KEY, Roles } from '@ovds/shared-domains-infra';
