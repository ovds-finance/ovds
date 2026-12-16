import { readFileSync } from 'fs';
import * as path from 'path';

import { describe, it, expect } from 'vitest';

/**
 * AGENTS.md §1.1 regression guard: the offline sync ingest endpoint must
 * authenticate with an M2M API key and must ALWAYS take the tenant from the
 * authenticated key — never from the request body. A body-supplied tenantId
 * would let a compromised POS terminal write journals into another tenant.
 *
 * The pos-pwa app in this checkout is env-only (no source); the deployed
 * implementation of this invariant lives in apps/ovds-sync, so this suite
 * statically guards that controller + processor instead.
 */

const SYNC_APP_SRC = path.resolve(__dirname, '../../../ovds-sync/src');
const controller = readFileSync(path.join(SYNC_APP_SRC, 'sync.controller.ts'), 'utf8');
const processor = readFileSync(path.join(SYNC_APP_SRC, 'offline-sync.processor.ts'), 'utf8');

describe('pos-pwa / ovds-sync tenant isolation (AGENTS §1.1)', () => {
  it('exposes the batch ingest route behind M2mApiKeyGuard', () => {
    expect(controller).toMatch(/@Post\(\s*['"]batch['"]\s*\)/);
    expect(controller).toMatch(/@UseGuards\(\s*M2mApiKeyGuard\s*\)/);
  });

  it('derives tenantId from the authenticated key, not the body', () => {
    expect(controller).toMatch(/req\?\.m2m\?\.tenantId/);
  });

  it('overrides any body-supplied tenantId with the authenticated one', () => {
    expect(controller).toMatch(/tenantId:\s*authenticatedTenantId/);
  });

  it('processor re-checks batch scope against the authenticated principal', () => {
    expect(processor).toMatch(/assertScopedToKey\(/);
  });

  it('persists batches under the principal tenant, never a client tenant', () => {
    expect(processor).toMatch(/tenantId:\s*principal\.tenantId/);
  });
});
