import { now, subDuration, toMillisecondsSinceEpoch } from 'iso-time';
import { genTempDir, given, then, when } from 'test-fns';

import { getHostUptimeMsOrNull } from '@src/infra/host/getHostUptimeMsOrNull';
import { withFileLock } from '@src/infra/lock/withFileLock';

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAllMechInvocationsAliveSince } from './getAllMechInvocationsAliveSince';

/** how long this box has been up, to the hundredth; 0 on one that can't say */
const getUptimeMs = (): number => getHostUptimeMsOrNull() ?? 0;

/** let that much time go by, with no turn for anyone else */
const waitMs = (ms: number): void => {
  const until = getUptimeMs() + ms;
  while (getUptimeMs() < until);
};

describe('getAllMechInvocationsAliveSince', () => {
  given('[case1] an invocation that begins just as they are listed', () => {
    when('[t0] it is at work for a tenth of a second by then', () => {
      then('it runs since before now, for as long as that', async () => {
        const runtime = genTempDir({ slug: 'alive-since' });
        const path = join(runtime, 'invocations', 'one');
        mkdirSync(join(runtime, 'invocations'));
        writeFileSync(path, '');

        // its dir is asked for as the list begins, so it begins right there, and never by chance
        let begun = false;
        const context = {
          get runtime(): string {
            if (begun) return runtime;
            begun = true;
            waitMs(20);
            const bornNs = getUptimeMs() * 1e6;
            writeFileSync(
              path,
              `invocation\tone\tskill://a\tcall\t-\t-\t-\t-\t${bornNs}\t/n\tyes\nbegan\n`,
            );
            waitMs(100);
            return runtime;
          },
        };
        const at = now();
        const [found] = await withFileLock({ path, wait: 'PT5S' }, async () =>
          getAllMechInvocationsAliveSince({ now: at }, context),
        );
        expect(
          toMillisecondsSinceEpoch(found?.since ?? at),
        ).toBeLessThanOrEqual(
          toMillisecondsSinceEpoch(subDuration(at, { milliseconds: 100 })),
        );
      });
    });
  });
});
