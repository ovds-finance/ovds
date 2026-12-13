import { describe, expect, it } from 'vitest';

import { advanceDate } from './recurring.service';

describe('advanceDate', () => {
  const start = new Date('2026-01-31T00:00:00.000Z');

  it('advances weekly by 7 days', () => {
    expect(advanceDate(start, 'WEEKLY').toISOString()).toBe('2026-02-07T00:00:00.000Z');
  });

  it('advances monthly', () => {
    expect(advanceDate(new Date('2026-01-15T00:00:00.000Z'), 'MONTHLY').toISOString()).toBe(
      '2026-02-15T00:00:00.000Z',
    );
  });

  it('advances quarterly and yearly', () => {
    expect(advanceDate(start, 'QUARTERLY').toISOString()).toBe('2026-04-30T00:00:00.000Z');
    expect(advanceDate(start, 'YEARLY').toISOString()).toBe('2027-01-31T00:00:00.000Z');
  });
});
