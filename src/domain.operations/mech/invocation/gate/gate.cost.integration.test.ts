import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechGate } from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';

import { readFileSync } from 'node:fs';

jest.setTimeout(60_000);

/** how long a process was on a core, in ns, as the scheduler counts it */
const cpuOf = (pid: number | undefined): number =>
  Number(readFileSync(`/proc/${pid}/schedstat`, 'utf8').split(' ')[0]);

const medianOf = (all: number[]): number =>
  all.sort((a, b) => a - b)[Math.floor(all.length / 2)] ?? Number.NaN;

describe('mech.gate, what the watch itself uses', () => {
  given('[case1] a skill with every limit set but those of a disk', () => {
    const gate = useBeforeAll(() =>
      genSampleMechGate({
        slug: 'gate-cost',
        files: {
          own: [
            'skills:',
            '  say.hello:',
            '    budget:',
            '      time: { wall: PT1M, cpu: PT1M }',
            "      iron: { cpu: { rate: 'CORE 2' }, ram: { size: 'GiB 1' } }",
            "      proc: { width: 'TASK 9', depth: 'TASK 99' }",
          ],
        },
      }),
    );
    afterAll(() => gate.teardown());

    when('[t0] a sound one is over', () => {
      then('its gate used some 3 ms of cpu, and 20 at most', async () => {
        for (let n = 0; n < 21; n++) await gate.invoke({ does: 'exit 0' });
        const costs = gate
          .getAllRecords()
          .flatMap((record) => [
            Number(
              /^PT([\d.]+)S$/.exec(String(record.overhead?.time.cpu))?.[1],
            ) * 1000,
          ]);
        expect(costs.length).toEqual(21);
        // the middle one, since a busy box makes any single one dearer
        expect(medianOf(costs)).toBeGreaterThan(0);
        expect(medianOf(costs)).toBeLessThan(20);
      });
    });
    when('[t1] one only waits', () => {
      then('its gate is asleep, but for a look now and then', async () => {
        const { gate: child, said } = gate.start({ does: 'sleep 3' });
        await getUntilSo(() => gate.getAllPids().length > 0);
        await new Promise((done) => setTimeout(done, 500));
        const before = cpuOf(child.pid);
        await new Promise((done) => setTimeout(done, 2000));

        // some 0.14 ms, for one or two looks at whether its work was moved (F385). a thousandth of a core at most
        expect(cpuOf(child.pid) - before).toBeLessThan(2_000_000);
        await said;
      });
    });
  });
});
