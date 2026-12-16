import { readFileSync } from 'fs';
import * as path from 'path';

import { describe, it, expect } from 'vitest';

/**
 * AGENTS.md §1.4 regression guard (mobile side of the realtime contract).
 *
 * The mobile app has no source in this checkout, so this suite guards the
 * server half of the contract mobile depends on: the gateway's joinRoom
 * handler destructures `{ room }` from the payload and silently drops
 * anything else. Mobile's `connectRealtime(token, userId)` must therefore
 * emit `{ room: '<name>' }` — a bare string would leave the device in no
 * room with no error anywhere. The frontend half of this contract is
 * guarded by apps/frontend/src/test/realtime-contract.test.ts.
 */

const GATEWAY = path.resolve(__dirname, '../../../../backend/src/notifications/realtime.gateway.ts');
const gateway = readFileSync(GATEWAY, 'utf8');

describe('realtime gateway joinRoom contract (AGENTS §1.4)', () => {
  it('handles joinRoom with an object payload carrying room', () => {
    expect(gateway).toMatch(/@SubscribeMessage\(\s*['"]joinRoom['"]\s*\)/);
    expect(gateway).toMatch(/@MessageBody\(\)\s*payload:\s*\{\s*room:\s*string\s*\}/);
  });

  it('guards on payload.room before joining (bare strings no-op by design)', () => {
    expect(gateway).toMatch(/if\s*\(\s*payload\?\.room\s*\)/);
    expect(gateway).toMatch(/client\.join\(payload\.room\)/);
  });

  it('handles leaveRoom symmetrically', () => {
    expect(gateway).toMatch(/@SubscribeMessage\(\s*['"]leaveRoom['"]\s*\)/);
    expect(gateway).toMatch(/client\.leave\(payload\.room\)/);
  });
});
