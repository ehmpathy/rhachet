import { uptime } from 'node:os';
import { getHostUptimeMsOrNull } from './getHostUptimeMsOrNull';

describe('getHostUptimeMsOrNull', () => {
  it('is what the os says too, and never goes back', () => {
    const first = getHostUptimeMsOrNull() ?? 0;
    const second = getHostUptimeMsOrNull() ?? 0;
    expect(first).toBeGreaterThan(0);
    expect(second).toBeGreaterThanOrEqual(first);
    expect(Math.abs(uptime() * 1000 - second)).toBeLessThan(5_000);
  });
});
