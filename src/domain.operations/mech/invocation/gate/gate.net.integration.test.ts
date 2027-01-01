import { toMilliseconds } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleCgroupNode } from '@src/.test/infra/genSampleCgroupNode';
import {
  genSampleMechGate,
  type MechGateSaid,
} from '@src/.test/infra/genSampleMechGate';

import { type ChildProcess, spawn } from 'node:child_process';
import { readFileSync, rmSync, symlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';

jest.setTimeout(120_000);

const SPAN_S = 10;

/** all the cpu that a node and what was ever below it used, in ms, as the kernel counts it */
const getCpuMsOf = (node: string): number =>
  Number(
    /^usage_usec (\d+)$/m.exec(
      readFileSync(join(node, 'cpu.stat'), 'utf8'),
    )?.[1],
  ) / 1000;

const getCountIn = (node: string): number =>
  readFileSync(join(node, 'cgroup.procs'), 'utf8')
    .split('\n')
    .filter((line) => line.length > 0).length;

/** begins in that node, so all it ever uses is counted there */
const asThrough = (node: string): string[] => [
  'bash',
  '-c',
  'echo $$ > "$0/cgroup.procs"; exec "$@"',
  node,
];

/** once now, and once more each so many seconds, till the span is over */
const callEach = async (input: {
  every: number;
  call: () => void;
}): Promise<void> => {
  for (let at = 0; at < SPAN_S; at += input.every) {
    input.call();
    await new Promise((done) => setTimeout(done, input.every * 1000));
  }
};

/**
 * .what = one skill, called on and on with the watch and with none, side by side
 */
const useReplay = (input: { slug: string; does: string; every: number }) =>
  useBeforeAll(async () => {
    const gate = await genSampleMechGate({
      slug: input.slug,
      files: {
        own: ['skills: { say.hello: { budget: { time: { wall: PT1S } } } }'],
      },
    });

    // the settler as it ships, with no program of the test between
    const peer = join(dirname(gate.gate), 'run.bun.rhachet-roles.bc');
    rmSync(peer);
    symlinkSync(join(process.cwd(), 'bin', 'run.bun.rhachet-roles.bc'), peer);
    const bare = genSampleCgroupNode({ slug: `${input.slug}-bare` });
    const ours = genSampleCgroupNode({ slug: `${input.slug}-ours` });
    const calls: Promise<MechGateSaid>[] = [];
    const unwatched: ChildProcess[] = [];
    await Promise.all([
      callEach({
        every: input.every,
        call: () => {
          calls.push(
            gate.invoke({ does: input.does, through: asThrough(ours.node) }),
          );
        },
      }),
      callEach({
        every: input.every,
        call: () => {
          const [program = 'bash', ...words] = asThrough(bare.node);
          unwatched.push(
            spawn(program, [...words, 'bash', '-c', input.does], {
              stdio: 'ignore',
            }),
          );
        },
      }),
    ]);
    const said = await Promise.all(calls);
    const seen = {
      said,
      bare: { cpuMs: getCpuMsOf(bare.node), left: getCountIn(bare.node) },
      ours: {
        // the gates and the settlers; and what the skill itself used
        watchMs: getCpuMsOf(ours.node),
        skillMs: getCpuMsOf(gate.nodes),
        left: getCountIn(ours.node) + gate.getAllPids().length,
      },
      records: gate.getAllRecords(),
    };
    bare.teardown();
    ours.teardown();
    gate.teardown();
    return seen;
  });

describe('mech.gate, what it costs beside what it saves', () => {
  (
    [
      [
        'leaves a loop alive, called each second',
        {
          slug: 'net-leaves',
          does: "setsid bash -c 'while :; do bash -c :; sleep 0.13; done' < /dev/null > /dev/null 2>&1 & exit 0",
          every: 1,
        },
        'ended',
      ],
      [
        'never ends, called each 5 seconds',
        { slug: 'net-spins', does: 'while :; do :; done', every: 5 },
        'cancelled time.wall',
      ],
    ] as const
  ).forEach(([title, input, verdict], index) =>
    given(`[case${index + 1}] a skill that ${title}`, () => {
      const seen = useReplay(input);
      when(`[t0] ${SPAN_S} s have passed`, () => {
        then('with the watch, all of it counted in, less cpu is used', () => {
          const { watchMs, skillMs } = seen.ours;

          // on a busy box some 8 s against 0.6 s for the first, and 13 s against 2.2 s for the second. on github's,
          // where that loop is cheap, 0.78 s against 0.47 s. what is left alive costs more each second; the watch doesn't
          expect(watchMs + skillMs).toBeLessThan(seen.bare.cpuMs);
        });
        then('and none of it is left alive', () => {
          expect(seen.bare.left).toBeGreaterThan(0);
          expect(seen.ours.left).toEqual(0);
        });
        then('it was stopped at each breach, and at the third for good', () => {
          expect(seen.said.flatMap((one) => [one.verdicts.at(-1)])).toEqual(
            Array.from({ length: seen.said.length }, (_, n) =>
              n < 3 ? verdict : 'refused quarantined',
            ),
          );
        });
        then('what the records say of the watch is what it used', () => {
          const told = seen.records.reduce(
            (sum, record) =>
              sum +
              (record.overhead ? toMilliseconds(record.overhead.time.cpu) : 0),
            0,
          );
          const { watchMs } = seen.ours;
          const count = seen.records.length;

          // the bash that enters the node is that gate's own pid, so its start is told, and isn't in that node.
          // and what a settler spends as it ends is told by no one. both are the start and the end of a
          // program, so on a slower box they are more, as all of the watch is
          const most = Math.max(15 * count, watchMs / 3);
          expect({
            told,
            watchMs,
            count,
            isNear: Math.abs(watchMs - told) < most,
          }).toMatchObject({ isNear: true });
        });
      });
    }),
  );
});
