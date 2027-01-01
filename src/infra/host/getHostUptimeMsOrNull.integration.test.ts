import { given, then, useThen, when } from 'test-fns';

import { uptime } from 'node:os';
import { getHostUptimeMsOrNull } from './getHostUptimeMsOrNull';

describe('getHostUptimeMsOrNull', () => {
  given('[case1] a host that runs', () => {
    when('[t0] the uptime is read twice', () => {
      const read = useThen('it is read', () => ({
        first: getHostUptimeMsOrNull() ?? 0,
        second: getHostUptimeMsOrNull() ?? 0,
      }));

      then('it is above zero, and never goes back', () => {
        expect(read.first).toBeGreaterThan(0);
        expect(read.second).toBeGreaterThanOrEqual(read.first);
      });

      then('it is what the os says too', () => {
        expect(Math.abs(uptime() * 1000 - read.second)).toBeLessThan(5_000);
      });
    });
  });
});
