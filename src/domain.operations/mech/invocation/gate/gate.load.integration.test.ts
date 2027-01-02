import { toMilliseconds } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechGate } from '@src/.test/infra/genSampleMechGate';

import { type ChildProcess, spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';

jest.setTimeout(60_000);

/** a budget, what goes past it, and what goes near it */
const CASES = [
  {
    key: 'time.wall',
    budget: '{ time: { wall: PT0.5S } }',
    past: 'sleep 30',
    within: 'sleep 0.1',
  },
  {
    key: 'time.cpu',
    budget: '{ time: { cpu: PT0.4S } }',
    past: 'while :; do :; done',
    within:
      'end=$((SECONDS+1)); while [ $SECONDS -lt $end ]; do sleep 0.05; done',
  },
  {
    key: 'iron.ram.size',
    budget: "{ iron: { ram: { size: 'MiB 40' } } }",
    past: 'head -c 90M /dev/zero | tail -c 80M > /dev/null; sleep 30',
    within: 'head -c 20M /dev/zero | tail -c 20M > /dev/null',
  },
  {
    key: 'proc.depth',
    budget: "{ proc: { depth: 'TASK 12' } }",
    past: 'for n in $(seq 40); do sleep 30 & done; wait',
    within: 'for n in $(seq 5); do sleep 0.1 & done; wait',
  },
];

describe('mech.gate, on a box at twice its cores', () => {
  const others: ChildProcess[] = [];
  beforeAll(() => {
    for (let n = 0; n < availableParallelism() * 2; n++)
      others.push(
        spawn('bash', ['-c', 'while :; do :; done'], { stdio: 'ignore' }),
      );
  });
  afterAll(() => {
    for (const other of others) other.kill('SIGKILL');
  });

  CASES.forEach(({ key, budget, past, within }, index) =>
    given(`[case${index + 1}] a budget of ${key}`, () => {
      const gate = useBeforeAll(() =>
        genSampleMechGate({
          slug: `load-${key.replace(/\./g, '-')}`,
          files: { own: [`skills: { say.hello: { budget: ${budget} } }`] },
        }),
      );
      afterAll(() => gate.teardown());

      when('[t0] one goes past it', () => {
        then('it is ended by that key, as on any box', async () => {
          const said = await gate.invoke({ does: past });
          expect(said).toMatchObject({
            exit: 201,
            verdicts: ['began', `cancelled ${key}`],
          });
          expect(toMilliseconds(said.wall)).toBeLessThan(5000);
          expect(gate.getAllPids()).toEqual([]);
        });
        if (key === 'time.cpu')
          then('within a second of cpu past its line', async () => {
            // where its settler fails, its record is left here to read
            gate.setPeer('exit 1');
            await gate.invoke({ does: past });
            const cpu = gate.getAllRecordsOwed()[0]?.report?.used.time.cpu;
            const cpuMs = cpu ? toMilliseconds(cpu) : Number.NaN;
            expect(cpuMs).toBeGreaterThanOrEqual(400);
            expect(cpuMs).toBeLessThan(1400);
          });
      });
      when('[t1] one stays within it', () => {
        then('it is let be', async () => {
          expect(await gate.invoke({ does: within })).toMatchObject({
            exit: 0,
            verdicts: ['began', 'ended'],
          });
        });
      });
    }),
  );
});
