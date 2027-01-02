import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';

import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleRepoWithMechs } from '@src/.test/assets/genSampleRepoWithMechs';
import { genSampleCgroupNode } from '@src/.test/infra/genSampleCgroupNode';
import { setMechBudgetsFile } from '@src/domain.operations/mech/budget/setMechBudgetsFile';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import { measureAverageMs } from '@/blackbox/.test/infra/measureAverageMs';
import { RUN_PERF_TEST } from '@/blackbox/.test/infra/RUN_PERF_TEST';

/**
 * .what = path to the compiled rhachet CLI binary
 * .why = performance tests measure the bun-compiled dispatcher
 */
const RHACHET_BIN = resolve(__dirname, '../../bin/run');

jest.setTimeout(600_000);

describe('rhachet run --skill performance (collocated)', () => {
  given.runIf(RUN_PERF_TEST)(
    '[case1] repo with collocated perf-role (no link required)',
    () => {
    const repo = useBeforeAll(async () => {
      // collocated roles are already in .agent/ - no link step needed
      const r = genTestTempRepo({ fixture: 'with-perf-collocated' });
      return r;
    });

    when('[t0] run --skill perf.test', () => {
      let avgMs: number;

      beforeAll(() => {
        avgMs = measureAverageMs({
          runs: 30,
          fn: () => {
            spawnSync(RHACHET_BIN, ['run', '--skill', 'perf.test'], {
              cwd: repo.path,
              stdio: 'pipe',
            });
          },
        });
      });

      then('total execution time averages under 250ms across 30 runs', () => {
        // 250ms accounts for: warm bun binary (~40ms) + CLI (~50ms) + skill (~30ms) + variance
        // actual warm-cache: ~36ms; threshold allows for cold cache + CI variance
        // see: .agent/repo=.this/role=any/briefs/perf.run.skill.md
        expect(avgMs).toBeLessThan(250);
      });
    });
    },
  );

  given.runIf(RUN_PERF_TEST)(
    '[case2] two like skills, one with every budget of time, cpu, ram, and processes',
    () => {
      const repo = genSampleRepoWithMechs({
        slug: 'run-skill-cost',
        files: {
          own: [
            'skills:',
            '  use.testdb:',
            '    budget:',
            '      time: { wall: PT1M, cpu: PT1M }',
            "      iron: { cpu: { rate: 'CORE 2' }, ram: { size: 'GiB 1' } }",
            "      proc: { width: 'TASK 99', depth: 'TASK 999' }",
          ],
        },
      });
      const place = useBeforeAll(async () => {
        mkdirSync(join(repo.gitroot, '.git'));
        for (const skill of ['use.testdb', 'say.hello']) {
          const path = join(
            repo.gitroot,
            `.agent/repo=.this/role=any/skills/${skill}.sh`,
          );
          writeFileSync(path, '#!/bin/sh\nexit 0\n');
          chmodSync(path, 0o755);
        }
        await setMechBudgetsFile({}, repo.context);
        return {
          ...genSampleCgroupNode({ slug: 'run-skill-cost' }),
          home: genTempDir({ slug: 'run-skill-cost-home' }),
        };
      });
      afterAll(() => place.teardown());

      /** what the kernel counts for one call, in ms: the skill's own part is in the gate's node, so not here */
      const getCpuOf = (input: { skill: string }): number => {
        const stat = join(place.node, 'cpu.stat');
        const read = (): number =>
          Number(/^usage_usec (\d+)$/m.exec(readFileSync(stat, 'utf8'))?.[1]);
        const before = read();
        const ran = spawnSync(
          '/bin/sh',
          [
            '-c',
            'echo $$ > "$1" && exec "$2" run --skill "$3"',
            'sh',
            join(place.node, 'cgroup.procs'),
            RHACHET_BIN,
            input.skill,
          ],
          {
            cwd: repo.gitroot,
            env: { ...process.env, HOME: place.home },
          },
        );
        expect(ran.stderr.toString('utf8')).toEqual('');
        expect(ran.status).toEqual(0);
        return (read() - before) / 1000;
      };

      when('[t0] each is called 200 times, by turns', () => {
        then('a budget costs 10 ms of cpu at most, at the median of the pairs', () => {
          getCpuOf({ skill: 'use.testdb' });
          getCpuOf({ skill: 'say.hello' });
          const apart = Array.from(
            { length: 200 },
            () =>
              getCpuOf({ skill: 'use.testdb' }) -
              getCpuOf({ skill: 'say.hello' }),
          ).sort((a, b) => a - b);
          expect(apart[100]).toBeLessThanOrEqual(10);
        });
      });
    },
  );
});
