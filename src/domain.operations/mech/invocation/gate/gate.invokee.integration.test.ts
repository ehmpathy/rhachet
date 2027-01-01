import { toMilliseconds } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import {
  genSampleMechGate,
  HELLO,
  type SAMPLE_MECH_FILES_ASK,
  WAX,
} from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Gate = Awaited<ReturnType<typeof genSampleMechGate>>;

jest.setTimeout(60_000);

const TESTDB = 'skill://repo=.this/role=any/skill=use.testdb';
const TIDE = 'skill://repo=surfschool/role=surfer/skill=tide.guard';

const useGateWith = (slug: string, files: SAMPLE_MECH_FILES_ASK): Gate => {
  const gate = useBeforeAll(() => genSampleMechGate({ slug, files }));
  afterAll(() => gate.teardown());
  return gate;
};

/** `say.hello` in a fence, by its one disk key */
const FENCED = (size: string, sum = ''): string[] => [
  ...(sum ? [`budget: { sum: ${sum} }`] : []),
  `skills: { say.hello: { budget: { iron: { disk: { size: '${size}' } } } } }`,
];

/** what bash runs to call a skill from inside another, as `rhx` would */
const callOf = (gate: Gate, skill: string, does: string): string =>
  `'${gate.gate}' start --tree '${gate.repo.gitroot}' --skill '${skill}' --trigg call --invoke - --words -- bash -c '${does}'`;

const recordOf = (
  gate: Gate,
  skill: string,
): MechInvocationRecord | undefined =>
  [...gate.getAllRecords(), ...gate.getAllRecordsOwed()].find(
    (record) => record.invoked.skill === skill,
  );

describe('mech.gate, a skill called from inside a disk fence', () => {
  given('[case1] an invoker with 1 MiB, and one that may write naught', () => {
    ['MiB 1', 'B 0'].forEach((size, index) =>
      when(`[t${index}] a skill that it calls exits 7, at '${size}'`, () => {
        const gate = useGateWith('invokee-exit', { own: FENCED(size) });
        then('it has that code and those words, and a record', async () => {
          const said = await gate.invoke({
            does: `${callOf(gate, WAX, 'echo waxed; head -c 1M /dev/zero >&2; exit 7')} 2> >(tail -c 20 | tr "\\0" x >&2); echo "it said $?"; sleep 0.1`,
          });
          expect(said).toMatchObject({
            exit: 0,
            verdicts: ['began', 'ended'],
            stdout: 'waxed\nit said 7\n',
          });
          expect(said.err).toMatch(/x{20}$/);
          expect(recordOf(gate, WAX)).toMatchObject({
            outcome: { how: 'ended', exit: 7 },
            strike: null,
          });
          expect(gate.getAllFiles()).toEqual([]);
          expect(gate.getAllNodes()).toEqual([]);
          expect(readdirSync(join(gate.runtimeOfTree, 'gates'))).toEqual([]);
        });
      }),
    );
  });

  given('[case2] an invokee with a budget of its own', () => {
    const gate = useGateWith('invokee-budget', {
      own: FENCED('MiB 1'),
      package: [
        'skills:',
        '  wax.board: { budget: { time: { wall: PT0.3S } } }',
        "  tide.guard: { budget: { iron: { disk: { size: 'MiB 9' } } } }",
      ],
    });

    when('[t0] it is past its wall', () => {
      then('it alone is ended, and its invoker goes on', async () => {
        // with no settler, its record stays in its file
        gate.setPeer('exit 1');
        const said = await gate.invoke({
          does: `${callOf(gate, WAX, 'sleep 30')}; echo "it said $?"`,
        });
        expect(said).toMatchObject({
          verdicts: ['began', 'ended'],
          stdout: 'it said 201\n',
        });
        expect(said.err).toContain('cancelled time.wall');
        expect(toMilliseconds(said.wall)).toBeLessThan(3000);
        expect(recordOf(gate, WAX)?.outcome).toMatchObject({
          how: 'cancelled',
          cause: 'time.wall',
        });
      });
    });
    when('[t1] it writes outside the dir of its invoker', () => {
      then('that is denied, and in there it may write', async () => {
        const own = join(gate.repo.gitroot, 'theirs');
        const said = await gate.invoke({
          does: callOf(
            gate,
            WAX,
            `echo a > "${own}" || echo denied; echo b > "$RHACHET_MECH_DIR/b" && echo written`,
          ),
        });
        expect(said.stdout).toEqual('denied\nwritten\n');
        expect(existsSync(own)).toEqual(false);
      });
    });
    when('[t2] it has a disk budget, and writes past that of both', () => {
      then('the bytes are of its invoker, which is ended', async () => {
        const said = await gate.invoke({
          does: callOf(
            gate,
            TIDE,
            'dd if=/dev/zero of="$RHACHET_MECH_DIR/c" bs=64k count=64 status=none',
          ),
        });
        expect(said).toMatchObject({
          exit: 201,
          verdicts: ['began', 'cancelled iron.disk.size'],
        });
        await getUntilSo(() => !!recordOf(gate, TIDE));
        const record = recordOf(gate, TIDE);
        expect(record?.outcome).toMatchObject({ cause: 'interrupted' });
        expect(record?.report?.unkept).toEqual(['iron.disk.size']);
        expect(record?.report?.used.iron.disk).toEqual(null);
      });
    });
    when('[t3] it calls one more', () => {
      then('that one has its place too, three deep', async () => {
        const inner = callOf(gate, TIDE, 'exit 9').replace(/'/g, '"');
        const said = await gate.invoke({
          does: `${callOf(gate, TESTDB, `${inner}; exit $?`)}; echo "it said $?"`,
        });
        expect(said.stdout).toEqual('it said 9\n');
        expect(recordOf(gate, TESTDB)?.outcome).toMatchObject({ exit: 9 });
      });
    });
  });

  given('[case3] an invokee that may not begin', () => {
    const gate = useGateWith('invokee-refused', {
      own: FENCED('MiB 1'),
      package: [
        'skills:',
        '  wax.board: { keeper: { reason: a daemon that melts wax } }',
      ],
    });

    when('[t0] it is a keeper', () => {
      then('it is refused, with no strike', async () => {
        const said = await gate.invoke({
          does: `${callOf(gate, WAX, 'echo it ran')}; echo "it said $?"`,
        });
        expect(said).toMatchObject({
          verdicts: ['began', 'ended'],
          stdout: 'it said 2\n',
        });
        expect(said.err).toContain('refused keeper-in-fence');
        expect(recordOf(gate, WAX)).toMatchObject({
          outcome: { how: 'refused', cause: 'keeper-in-fence' },
          strike: null,
        });
      });
    });
    when('[t1] no gate answers', () => {
      then('its caller is told, and it never ran twice', async () => {
        const said = await gate.invoke({
          does: `export RHACHET_MECH_GATE=/nowhere/at/all; ${callOf(gate, TIDE, 'echo it ran')}; echo "it said $?"`,
        });
        expect(said.stdout).toEqual('it said 1\n');
        expect(said.err).toContain('unable no-node');
      });
    });
  });

  given("[case4] a repo's sum of one", () => {
    const gate = useGateWith('invokee-sum', {
      own: FENCED('MiB 1'),
      repo: ["budget: { sum: { proc: { width: 'TASK 1' } } }"],
    });

    when('[t0] the one there is calls another', () => {
      then('that is one task, so it runs', async () => {
        const said = await gate.invoke({
          does: `${callOf(gate, WAX, 'exit 0')} && echo ran`,
        });
        expect(said.stdout).toEqual('ran\n');
      });
    });
  });

  given('[case5] an end from outside', () => {
    const gate = useGateWith('invokee-ends', { own: FENCED('MiB 1') });

    when('[t0] the invoker is ended', () => {
      then('the invokee is too, and each has one record', async () => {
        const { gate: child, said } = gate.start({
          does: callOf(gate, WAX, 'sleep 30'),
        });
        await getUntilSo(() => gate.getAllNodes().length === 2);
        child.kill('SIGTERM');
        expect((await said).verdicts).toEqual([
          'began',
          'cancelled interrupted',
        ]);
        await getUntilSo(() => gate.getAllPids().length === 0);
        await getUntilSo(() => !!recordOf(gate, WAX));
        expect(recordOf(gate, WAX)?.outcome).toMatchObject({
          cause: 'interrupted',
        });
      });
    });
    when('[t1] the call itself is told to end', () => {
      then('its trap has its word, and its invoker goes on', async () => {
        const does = `trap "echo trapped; exit 5" TERM; echo > "$RHACHET_MECH_DIR/up"; sleep 30 & wait`;
        const said = await gate.invoke({
          does: `${callOf(gate, TESTDB, does)} & while [ ! -e "$RHACHET_MECH_DIR/up" ]; do sleep 0.02; done; kill -TERM $!; wait $!; echo "it said $?"`,
        });
        expect(said.stdout).toEqual('trapped\nit said 5\n');
        expect(recordOf(gate, TESTDB)?.outcome).toMatchObject({
          cause: 'interrupted',
        });
      });
    });
  });

  given('[case6] a hook with a disk key, joined from outside', () => {
    const gate = useGateWith('invokee-hook', {
      own: FENCED('MiB 1'),
    });

    when('[t0] it writes within its size', () => {
      then('it is in a fence of its own, and is counted', async () => {
        const said = await gate.joinHook({
          does: `echo a > "$RHACHET_MECH_DIR/a" && echo written; echo b > '${gate.repo.gitroot}/b' || echo denied; ${callOf(gate, WAX, 'exit 3')}; echo "it said $?"`,
        }).said;
        expect(said).toMatchObject({
          verdicts: ['began', 'ended'],
          stdout: 'written\ndenied\nit said 3\n',
        });
        const report = recordOf(gate, HELLO)?.report;
        expect(report?.unkept).toEqual([]);
        expect(report?.used.iron.disk?.size).toMatch(/^B \d+$/);
      });
    });
    when('[t1] it writes past it', () => {
      then('it is ended', async () => {
        const said = await gate.joinHook({
          does: 'dd if=/dev/zero of="$RHACHET_MECH_DIR/c" bs=64k count=64 status=none; echo on',
        }).said;
        expect(said).toMatchObject({
          verdicts: ['began', 'cancelled iron.disk.size'],
          stdout: '',
        });
      });
    });
    when('[t2] this box is known to keep no disk key', () => {
      then('it runs in no fence, and its record says so', async () => {
        const known = join(gate.runtimeOfTree, '..', 'disk');
        expect(readFileSync(known, 'utf8')).toEqual('kept\n');
        writeFileSync(known, 'unkept\n');

        // a settler tells of it, and writes its record too
        gate.setPeerReal();
        const said = await gate.joinHook({ does: 'echo plain' }).said;
        writeFileSync(known, 'kept\n');
        expect(said.stdout).toEqual('plain\n');
        expect(gate.getAllRecords().at(-1)?.report?.unkept).toEqual([
          'iron.disk.size',
        ]);
      });
    });
  });
});
