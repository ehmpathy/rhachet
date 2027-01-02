import { toMilliseconds } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechGate } from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/** what one invocation printed, by its own name, as the journal has it so far */
const getWordsOf = (slug: string): string[] =>
  execFileSync('journalctl', [
    '--user',
    '--no-pager',
    '--quiet',
    '--output',
    'cat',
    '--identifier',
    `rhachet-${slug}`,
  ])
    .toString('utf8')
    .split('\n')
    .filter((line) => line.length > 0);

describe("mech.gate, an invocation's own words", () => {
  given('[case1] a call', () => {
    const gate = useBeforeAll(() =>
      genSampleMechGate({ slug: 'output-call', files: {} }),
    );
    afterAll(() => gate.teardown());

    when('[t0] it prints on both', () => {
      then('each comes to its invoker, and none to the journal', async () => {
        const said = await gate.invoke({
          does: 'echo waxed; echo the wax is low >&2',
        });
        expect(said).toMatchObject({
          stdout: 'waxed\n',
          err: 'the wax is low\n',
        });
        const [record] = gate.getAllRecords();
        expect(getWordsOf(record?.slug ?? '')).toEqual([]);
      });
    });
  });

  given('[case2] a tick, and an event', () => {
    const gate = useBeforeAll(() =>
      genSampleMechGate({ slug: 'output-trigg8', files: {} }),
    );
    afterAll(() => gate.teardown());

    when('[t0] each prints on both', () => {
      then('the journal has it, under the name of each', async () => {
        for (const trigg of ['cron://PT1H', 'sock://github.events'])
          expect(
            await gate.invoke({
              trigg,
              flags: ['--trigg8', '5c1f09aa'],
              does: `echo waxed on ${trigg}; echo the wax is low >&2; exit 7`,
            }),
          ).toMatchObject({ exit: 7, stdout: '', err: '' });

        const records = gate.getAllRecords();
        expect(records.length).toEqual(2);
        for (const { slug, invoked } of records) {
          await getUntilSo(() => getWordsOf(slug).length === 2);
          expect(getWordsOf(slug)).toEqual([
            `waxed on ${invoked.trigg}`,
            'the wax is low',
          ]);
        }
      });
    });
    when('[t1] a process that it leaves prints later', () => {
      then('its gate is over, and those words are there too', async () => {
        const before = gate.getAllRecords().length;
        const said = await gate.invoke({
          trigg: 'cron://PT1H',
          flags: ['--trigg8', '5c1f09aa'],
          does: '(sleep 0.8; echo said after its end) & echo began',
        });

        // no stream of it is one that its invoker waits on
        expect(toMilliseconds(said.wall)).toBeLessThan(700);
        const slug = gate.getAllRecords()[before]?.slug ?? '';
        await getUntilSo(() => getWordsOf(slug).length === 2);
        expect(getWordsOf(slug)).toEqual(['began', 'said after its end']);
      });
    });
    when('[t2] it looks at what it has open', () => {
      then('there is naught of the gate, and naught to read', async () => {
        const before = gate.getAllRecords().length;
        await gate.invoke({
          trigg: 'cron://PT1H',
          flags: ['--trigg8', '5c1f09aa'],
          does: 'readlink /proc/self/fd/{0..99}; echo done',
        });
        const slug = gate.getAllRecords()[before]?.slug ?? '';
        await getUntilSo(() => getWordsOf(slug).includes('done'));
        const [stdin, stdout, stderr, ...others] = getWordsOf(slug);
        expect(stdin).toEqual('/dev/null');
        expect(stdout).toMatch(/^socket:/);
        expect(stderr).toMatch(/^socket:/);
        expect(others).toEqual(['done']);
      });
    });
  });

  given('[case3] a call that prints without end on its stderr', () => {
    const gate = useBeforeAll(() =>
      genSampleMechGate({ slug: 'output-flood', files: {} }),
    );
    afterAll(() => gate.teardown());

    when('[t0] it is at work', () => {
      then('the gate has the last of it alone in its ram', async () => {
        const { gate: child, said } = gate.start({
          does: 'head -c 200000000 /dev/zero | tr "\\0" x >&2; echo; echo the end >&2',
        });
        const peaks: number[] = [];
        const look = setInterval(() => {
          try {
            const status = readFileSync(`/proc/${child.pid}/status`, 'utf8');
            peaks.push(Number(/VmHWM:\s+(\d+)/.exec(status)?.[1] ?? 0));
          } catch {
            // it is over
          }
        }, 5);
        const { err, exit } = await said;
        clearInterval(look);
        expect(exit).toEqual(0);
        expect(err.length).toEqual(1024 ** 2);
        expect(err.endsWith('xthe end\n')).toEqual(true);

        // in KiB: twice what it keeps, before it cuts, and itself
        expect(Math.max(...peaks)).toBeGreaterThan(0);
        expect(Math.max(...peaks)).toBeLessThan(8 * 1024);
      });
    });
  });
});
