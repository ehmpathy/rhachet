import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import { invokeRhachetCliBinary } from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import { measureAverageMs } from '@/blackbox/.test/infra/measureAverageMs';
import { RUN_PERF_TEST } from '@/blackbox/.test/infra/RUN_PERF_TEST';

/**
 * .what = path to the compiled rhachet CLI binary
 * .why = performance tests measure the bun-compiled dispatcher
 */
const RHACHET_BIN = resolve(__dirname, '../../bin/run');

describe('rhachet roles cost performance (published)', () => {
  given.runIf(RUN_PERF_TEST)(
    '[case1] repo with published perf-role (requires link)',
    () => {
    const repo = useBeforeAll(async () => {
      const r = await genTestTempRepo({ fixture: 'with-perf-test' });

      // link the perf-role to make it available
      invokeRhachetCliBinary({
        args: ['roles', 'link', '--repo', 'perf-repo', '--role', 'perf-role'],
        cwd: r.path,
      });

      return r;
    });

    when('[t0] roles cost --repo perf-repo --role perf-role', () => {
      let avgMs: number;

      // it reads the box's ledger too, and a real one is as big as its week was busy
      const home = genTempDir({ slug: 'perf-cost-home' });

      beforeAll(() => {
        avgMs = measureAverageMs({
          runs: 30,
          fn: () => {
            spawnSync(
              RHACHET_BIN,
              ['roles', 'cost', '--repo', 'perf-repo', '--role', 'perf-role'],
              {
                cwd: repo.path,
                env: { ...process.env, HOME: home },
                stdio: 'pipe',
              },
            );
          },
        });
      });

      then('total execution time averages under 250ms across 30 runs', () => {
        // 250ms accounts for: warm bun binary (~50ms) + CLI (~100ms) + role discovery (~50ms) + variance
        // actual warm-cache: ~69ms; threshold allows for cold cache + CI variance
        // see: .agent/repo=.this/role=any/briefs/perf.roles.cost.md
        expect(avgMs).toBeLessThan(250);
      });
    });
    },
  );
});
