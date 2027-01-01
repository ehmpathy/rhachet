import { MalfunctionError } from 'helpful-errors';
import { toMilliseconds } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechGate, HELLO } from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import { asMechBudgetAmount } from '@src/domain.operations/mech/budget/asMechBudgetAmount';

import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, rmdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(120_000);

const TESTDB = 'skill://repo=.this/role=any/skill=use.testdb';

/** at work for that long, on one core */
const SPIN = (seconds: number): string =>
  `bash -c 'until (( SECONDS >= ${seconds} )); do :; done'`;

/** as it stands inside of a pair of single quotes */
const asQuotedWithin = (text: string): string => text.replace(/'/g, `'\\''`);

/**
 * .what = a program of the shape jest has on such a box: as it starts it has systemd move it to a scope,
 *   and then its workers do the work
 */
const asMovedRun = (input: { scope: string; does: string }): string => {
  const move = [
    'busctl --user call org.freedesktop.systemd1 /org/freedesktop/systemd1',
    "org.freedesktop.systemd1.Manager StartTransientUnit 'ssa(sv)a(sa(sv))'",
    `${input.scope} fail 2 PIDs au 1 $$ Slice s app.slice 0`,
  ].join(' ');
  return [
    // a parent that isn't moved, as npm is to jest
    `XDG_RUNTIME_DIR='${process.env['XDG_RUNTIME_DIR']}' bash -c '`,
    `${asQuotedWithin(move)} > /dev/null || exit 9`,
    `until grep -q ${input.scope} /proc/self/cgroup; do sleep 0.02; done`,
    asQuotedWithin(input.does),
    "'; code=$?; echo over; exit $code",
  ].join('\n');
};

describe('mech.gate, where a tool of the box moves what a skill started', () => {
  const gate = useBeforeAll(() =>
    genSampleMechGate({
      slug: 'gate-away',
      files: {
        own: [
          'skills: { use.testdb: { budget: { time: { cpu: PT2S, wall: PT60S } } } }',
        ],
      },
    }),
  );
  afterAll(() => gate.teardown());
  const genScope = (): string => `sample-run-${randomUUID()}.scope`;
  const getLastOf = (skill: string) => {
    const record = [...gate.getAllRecordsOwed(), ...gate.getAllRecords()]
      .filter((one) => one.invoked.skill === skill)
      .at(-1);
    if (!record?.report)
      throw new MalfunctionError('it has no record with a report', { skill });
    return { ...record, report: record.report };
  };

  given('[case1] a skill that no budget reaches', () => {
    when('[t0] its workers run in a scope of the box', () => {
      const scope = genScope();
      const said = useBeforeAll(() =>
        gate.invoke({
          skill: HELLO,
          does: asMovedRun({
            scope,
            does: `${SPIN(3)} & ${SPIN(3)} & wait; cat /proc/self/cgroup`,
          }),
        }),
      );
      then('they stay where the box wants them', () => {
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain(scope);
        expect(said.stdout).toContain('over');
      });
      then('and all they use is on its record', () => {
        const { used } = getLastOf(HELLO).report;

        // two of them for some 3 s each. on a full box they have less than a core each
        expect(toMilliseconds(used.time.cpu ?? 'PT0S')).toBeGreaterThan(2500);
        expect(used.proc.depth.max).not.toBeNull();
        expect(
          asMechBudgetAmount({ value: used.proc.depth.max ?? 'TASK 0' }),
        ).toBeGreaterThanOrEqual(5);
      });
    });
    when('[t1] one of them is left alive in there', () => {
      then('it is named on its record, and goes on', async () => {
        const said = await gate.invoke({
          skill: HELLO,
          does: asMovedRun({
            scope: genScope(),
            does: 'sleep 47 > /dev/null 2>&1 & echo "pid $!"; sleep 1.5',
          }),
        });
        const pid = Number(/^pid (\d+)$/m.exec(said.stdout)?.[1]);
        expect(existsSync(`/proc/${pid}`)).toEqual(true);
        process.kill(pid);
        expect(getLastOf(HELLO).report.cleanup.left).toEqual(['sleep 47']);
      });
    });
  });

  given('[case2] a skill with a budget', () => {
    when('[t0] its workers stay within it', () => {
      then('they are back in its own node, and it ends well', async () => {
        const said = await gate.invoke({
          skill: TESTDB,
          does: asMovedRun({
            scope: genScope(),

            // until it is back, since the gate looks ever less often. were it never back, its wall of 60 s ends it
            does: "until grep -q '/own$' /proc/self/cgroup; do sleep 0.05; done; cat /proc/self/cgroup",
          }),
        });
        expect(said).toMatchObject({ exit: 0, verdicts: ['began', 'ended'] });
        expect(said.stdout).toMatch(/^0::.*\/rhachet\/.*\/own$/m);
      });
    });
    when('[t1] its workers use more cpu than it allows', () => {
      then('it is cut short, with all of them', async () => {
        const scope = genScope();
        const said = await gate.invoke({
          skill: TESTDB,
          does: asMovedRun({
            scope,
            does: `echo "pid $$"; ${SPIN(47)} & ${SPIN(47)} & wait`,
          }),
        });
        expect(said).toMatchObject({
          exit: 201,
          verdicts: ['began', 'cancelled time.cpu'],
        });
        const pid = Number(/^pid (\d+)$/m.exec(said.stdout)?.[1]);
        await getUntilSo(() => !existsSync(`/proc/${pid}`));
        expect(gate.getAllPids()).toEqual([]);
      });
    });
    when('[t2] it is cut short before the first look', () => {
      then('one that was moved is found all the same', async () => {
        const { gate: child, said } = gate.start({
          skill: TESTDB,
          does: asMovedRun({
            scope: genScope(),
            does: 'echo "pid $$"; exec sleep 47',
          }),
        });
        let text = '';
        child.stdout?.on('data', (part: Buffer) => {
          text += part.toString('utf8');
          child.kill('SIGTERM');
        });
        const { verdicts, wall } = await said;
        expect(verdicts.at(-1)).toEqual('cancelled interrupted');
        expect(toMilliseconds(wall)).toBeLessThan(20_000);
        const pid = Number(/^pid (\d+)$/m.exec(text)?.[1]);
        await getUntilSo(() => !existsSync(`/proc/${pid}`));
      });
    });
  });

  given('[case3] nodes that are made and removed', () => {
    when('[t0] one comes after another', () => {
      then('each has a greater number, and none has one twice', async () => {
        // the nodes of this repo are there while an invocation is, and this person may make others in them
        const { said } = gate.start({ skill: HELLO, does: 'sleep 47' });
        await getUntilSo(() => gate.getAllPids().length > 0);
        const numbers = Array.from({ length: 500 }, () => {
          const node = join(gate.nodes, `sample-${randomUUID()}`);
          mkdirSync(node);
          const { ino } = statSync(node, { bigint: true });
          rmdirSync(node);
          return ino;
        });
        for (const pid of gate.getAllPids()) process.kill(pid, 'SIGKILL');
        await said;
        const pairs = numbers.slice(1).entries();
        for (const [at, ino] of pairs)
          expect(ino).toBeGreaterThan(numbers[at] ?? ino);
      });
    });
  });
});
