import { now } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import {
  genSampleMechGate,
  HELLO,
  WAX,
} from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import { daoMechBudgetStrikes } from '@src/access/daos/daoMechBudgetStrikes';
import { daoMechNotice } from '@src/access/daos/daoMechNotice';
import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import { MECH_CACHE_DIR } from '@src/domain.objects/mech/MECH_CACHE_DIR';

import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

type Gate = Awaited<ReturnType<typeof genSampleMechGate>>;

jest.setTimeout(90_000);

/** the real gate and the real settler, over a repo whose skills have a wall */
const useGate = (slug: string): Gate => {
  const gate = useBeforeAll(async () => {
    const made = await genSampleMechGate({
      slug,
      files: {
        own: [
          'skills: { say.hello: { budget: { time: { wall: PT0.3S }, proc: { width: TASK 1 } } } }',
        ],
        mod: ['skills: { wax.board: { budget: { time: { wall: PT20S } } } }'],
      },
    });
    made.setPeerReal();
    return made;
  });
  afterAll(() => gate.teardown());
  return gate;
};
const OF_CALL = { skill: HELLO, trigg: 'call', clone: null };
const HOOK = 'hook://brain.onStop';

/** the file that this day's records go to */
const getLedgerPath = (gate: Gate): string =>
  join(gate.ledger, `${now().slice(0, 10)}.jsonl`);

/** all that the ledger has, of any kind */
const getAllLines = (gate: Gate): { kind: string }[] =>
  readFileSync(getLedgerPath(gate), 'utf8')
    .split('\n')
    .filter((line) => line.length > 0)
    .flatMap((line) => [JSON.parse(line)]);

describe('setMechInvocationSettled, by the gate and the settler as they ship', () => {
  given('[case1] a skill that breaks its wall, four times', () => {
    const gate = useGate('settle-thrice');
    when('[t0] it is called, one after another', () => {
      then(
        'each of three says its strike, the third quarantines it, and the fourth never starts',
        async () => {
          const place = { kind: 'tree', tree: gate.repo.gitroot } as const;
          const [first, second, third] = [
            await gate.invoke({ does: 'sleep 9' }),
            await gate.invoke({ does: 'sleep 9' }),
            await gate.invoke({ does: 'sleep 9' }),
          ];
          for (const said of [first, second, third])
            expect(said).toMatchObject({
              exit: 201,
              verdicts: ['began', 'cancelled time.wall'],
            });
          expect(first?.say).toContain(
            '✋ ConstraintError: say.hello was cancelled at its budget\n',
          );
          expect(first?.say).toContain('strike = 1 of 3 in 1h\n');
          expect(second?.say).toContain('strike = 2 of 3 in 1h\n');
          expect(third?.say).toContain(', and is now quarantined\n');
          expect(third?.say).toContain(
            `rhx roles mech quarantine del --skill ${HELLO} --trigg call --mode apply\n`,
          );
          expect(
            daoMechQuarantineOrder.get.one({ place, reach: OF_CALL })?.order,
          ).toMatchObject({ ...OF_CALL, tree: gate.repo.gitroot });

          const fourth = await gate.invoke({ does: 'echo ran > ran' });
          expect(fourth.verdicts).toEqual(['refused quarantined']);
          expect(existsSync(join(gate.repo.gitroot, 'ran'))).toEqual(false);

          // a peer skill, and the same one on another trigg, go on
          expect(
            await gate.invoke({ skill: WAX, does: 'exit 0' }),
          ).toMatchObject({ exit: 0 });
          expect(
            await gate.invoke({ trigg: HOOK, does: 'exit 0' }),
          ).toMatchObject({ exit: 0 });
        },
      );
      then('each is on record once, and the quarantine beside them', () => {
        const struck = gate
          .getAllRecords()
          .filter((record) => record.strike !== null);
        expect(struck).toHaveLength(3);
        for (const record of struck) {
          expect(record.strike).toMatchObject({
            kind: 'invocation',
            key: 'time.wall',
            limit: { value: 'PT0.3S', from: 'skill' },
          });

          // the settler's own cost is in it: the start of bun alone is some 30 ms of cpu
          expect(record.overhead?.time.cpu).toMatch(/^PT0\.[0-9]+S$/);
        }
        expect(
          getAllLines(gate).filter(({ kind }) => kind === 'quarantine'),
        ).toMatchObject([
          {
            act: 'struck',
            order: { skill: HELLO, trigg: 'call', clone: null },
          },
        ]);
        expect(gate.getAllFiles()).toEqual([]);
      });
    });
  });

  given('[case2] a call past the one that may be live', () => {
    const gate = useGate('settle-width');
    when('[t0] the first is at work still', () => {
      then('the second is told why, struck, and never starts', async () => {
        const up = join(gate.repo.gitroot, 'up');
        const first = gate.start({ does: 'echo > up; sleep 0.25' });
        await getUntilSo(() => existsSync(up));
        const second = await gate.invoke({ does: 'exit 0' });
        await first.said;
        expect(second.verdicts).toEqual(['refused skill-full']);
        expect(second.say).toContain(
          'say.hello has 1 invocation live, as many as its budget allows\n',
        );
        expect(second.say).toContain('strike = 1 of 3 in 1h\n');
      });
    });
  });

  given('[case3] a hook that breaks its wall, with no one to read it', () => {
    const gate = useGate('settle-hook');
    when('[t0] it ran twice', () => {
      then('one mark waits for the next stop, with both in it', async () => {
        for (const _n of [1, 2])
          await gate.invoke({ trigg: HOOK, does: 'sleep 9' });
        const notices = daoMechNotice.get.all({
          place: { tree: gate.repo.gitroot, runtime: gate.runtimeOfTree },
        });
        expect(notices).toMatchObject([
          { notice: { kind: 'struck', skill: HELLO, trigg: HOOK } },
        ]);
        const [one] = notices;
        expect(
          one?.notice.kind === 'struck' ? one.notice.invocations : [],
        ).toHaveLength(2);
      });
    });
  });

  given('[case4] a process that is left, though it broke no key', () => {
    const gate = useGate('settle-orphan');
    when('[t0] its skill ends well', () => {
      then('it is ended, and the skill struck and told how', async () => {
        const said = await gate.invoke({
          skill: WAX,
          does: 'setsid sleep 30 > /dev/null 2>&1 & sleep 0.05',
        });
        expect(said).toMatchObject({ exit: 0, verdicts: ['began', 'ended'] });
        expect(said.say).toContain(
          'wax.board left a process alive after it ended\n',
        );
        expect(said.say).toContain('· sleep 30\n');
        expect(said.say).toContain('strike = 1 of 3 in 1h\n');
        expect(gate.getAllPids()).toEqual([]);
        expect(gate.getAllRecords().at(-1)?.strike).toEqual({ kind: 'orphan' });
      });
    });
  });

  given('[case5] an invocation for an event', () => {
    const gate = useGate('settle-event');
    const trigg = 'sock://github.events';
    const strikesOf = (clone: string | null): number =>
      daoMechBudgetStrikes.get({
        tree: gate.repo.gitroot,
        reach: { skill: HELLO, trigg, clone },
      }).length;
    when('[t0] its events are tried again', () => {
      then('it is told of, and naught is counted', async () => {
        const said = await gate.invoke({
          trigg,
          flags: ['--trigg8', '0a1b2c3d', '--strikes', 'no'],
          does: 'sleep 9',
        });
        expect(said.say).toContain(
          'strike = none, since its events are tried again; the last try strikes\n',
        );
        expect(strikesOf(null)).toEqual(0);
        expect(gate.getAllRecords().at(-1)?.strike).toEqual(null);
      });
    });
    when('[t1] it was for one clone', () => {
      then('its strike is of that clone alone', async () => {
        const clone = '1a2b3c4d-0000-4000-8000-000000000001';
        await gate.invoke({
          trigg,
          flags: ['--trigg8', '0a1b2c3d', '--clone', clone],
          does: 'sleep 9',
        });
        expect([strikesOf(clone), strikesOf(null)]).toEqual([1, 0]);
      });
    });
  });

  given('[case7] a disk key, on a box known to keep none', () => {
    const gate = useBeforeAll(async () => {
      const made = await genSampleMechGate({
        slug: 'settle-unkept',
        files: {
          own: [
            "skills: { say.hello: { budget: { iron: { disk: { size: 'MiB 1' } } } } }",
          ],
          mod: [],
        },
      });
      made.setPeerReal();
      return made;
    });
    afterAll(() => gate.teardown());
    when('[t0] it is called', () => {
      then(
        'it runs, unstruck, and which key was off is told now and at the stop',
        async () => {
          const known = join(gate.runtimeOfTree, '..', 'disk');
          await gate.invoke({ does: 'exit 0' });
          writeFileSync(known, 'unkept\n');
          const said = await gate.invoke({ does: 'exit 0' });
          writeFileSync(known, 'kept\n');
          expect(said).toMatchObject({ exit: 0, verdicts: ['began', 'ended'] });
          expect(said.say).toContain(
            '🟡 rhx say.hello ran without iron.disk.size, since this box did not keep it\n',
          );
          expect(gate.getAllRecords()).toMatchObject([
            { report: { unkept: [] }, strike: null },
            { report: { unkept: ['iron.disk.size'] }, strike: null },
          ]);
          expect(
            daoMechNotice.get.all({
              place: { tree: gate.repo.gitroot, runtime: gate.runtimeOfTree },
            }),
          ).toMatchObject([
            { notice: { kind: 'invocation-unwatched', text: said.say } },
          ]);
        },
      );
    });
  });

  given('[case6] a disk that takes no strike and no record', () => {
    const gate = useGate('settle-disk');
    when('[t0] the skill breaks its wall', () => {
      then('it is ended all the same, and each loss is told', async () => {
        const cache = join(gate.repo.gitroot, MECH_CACHE_DIR);
        mkdirSync(cache, { recursive: true });
        chmodSync(cache, 0o500);
        chmodSync(getLedgerPath(gate), 0o400);
        const said = await gate.invoke({ does: 'sleep 9' });
        chmodSync(cache, 0o700);
        expect(said.exit).toEqual(201);
        expect(said.say).toContain(
          '💥 MalfunctionError: say.hello was cancelled at its budget, but its strike could not be written\n',
        );
        expect(said.say).toContain(
          '💥 MalfunctionError: a record of say.hello could not be written\n',
        );
        expect(said.say).toContain('EACCES');
        expect(gate.getAllFiles()).toEqual([]);
        expect(
          daoMechNotice.get
            .all({
              place: { tree: gate.repo.gitroot, runtime: gate.runtimeOfTree },
            })
            .flatMap(({ notice }) => [notice.kind]),
        ).toEqual(['write-lost']);
      });
    });
  });
});
