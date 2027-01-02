import { addDuration, type IsoTimeStamp, now } from 'iso-time';
import { given, then, useBeforeAll, useThen, when } from 'test-fns';

import { genSampleMechSockEvent } from '@src/.test/assets/genSampleMechSockEvent';
import {
  genSampleMechTriggDeclared,
  genSampleMechTriggInstalled,
} from '@src/.test/assets/genSampleMechTriggs';
import { genSampleMechGate, HELLO } from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import { daoMechRoomWanted } from '@src/access/daos/daoMechRoomWanted';
import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import type { MechTriggDeclared } from '@src/domain.objects/mech/MechTriggDeclared';
import { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';
import { asMechUnitTexts } from '@src/domain.operations/mech/triggs/units/asMechUnitTexts';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import {
  chmodSync,
  existsSync,
  mkdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { execMechSockPairOwed } from './execMechSockPairOwed';
import { execMechSockWake } from './execMechSockWake';

jest.setTimeout(120_000);

const SOCK = 'sock://github.events';
const TESTDB = 'skill://repo=.this/role=any/skill=use.testdb';
const TRIGG8 = 'aaaaaaaa';
const envWas = { ...process.env };
const cwdWas = process.cwd();

/** one sock of `.this/any`, as its mech.yml declares it */
const asFile = (of: {
  limit?: number;
  filter?: string;
  budget?: string;
  sum?: string;
}): string[] => [
  ...(of.sum ? [`budget: { sum: ${of.sum} }`] : []),
  ...(of.budget ? ['skills:', '  say.hello:', `    budget: ${of.budget}`] : []),
  ...(of.budget && of.sum ? [`  use.testdb: { budget: ${of.budget} }`] : []),
  'triggs:',
  '  sock:',
  `    - source: ${asSource(of)}`,
  `      filter: ${of.filter ? `{ what: '${of.filter}' }` : 'null'}`,
  '      invoke: rhx say.hello',
];
const asSource = (of: { limit?: number }): string =>
  `rhx get ${SOCK}${of.limit ? ` --limit ${of.limit}` : ''} --output echo`;
const asEvent = (exid: string, more: object = {}): string =>
  JSON.stringify({ exid, body: null, ...more });

/**
 * a repo with one sock, its unit in a home of the test's own, so that no systemd wakes it: the test does
 */
const useSock = (slug: string, of: Parameters<typeof asFile>[0] = {}) => {
  const gate = useBeforeAll(async () => {
    const made = await genSampleMechGate({ slug, files: { own: asFile(of) } });
    mkdirSync(join(made.repo.gitroot, '.git'));
    return made;
  });
  const placesOf = () => genMechTreePlaces({ gitroot: gate.repo.gitroot });
  const dir = () => join(gate.home, '.config', 'systemd', 'user');
  const putUnits = (
    triggs8: string[],
    declared: Partial<MechTriggDeclared> = {},
  ): void => {
    rmSync(dir(), { recursive: true, force: true });
    mkdirSync(dir(), { recursive: true });
    if (triggs8.length === 0) return;
    const triggs = triggs8.flatMap((trigg8) => [
      genSampleMechTriggInstalled({
        of: genSampleMechTriggDeclared({
          source: asSource(of),
          filter: of.filter ?? null,
          ...declared,
        }),
        trigg8,
      }),
    ]);
    for (const { name, text } of asMechUnitTexts({
      tree: placesOf().tree,
      unit: { kind: 'sock', trigg: SOCK, triggs },
      path: '/bin',
    }))
      writeFileSync(join(dir(), name), text);
  };

  /** the skill notes each batch it was handed, one a line, and then ends as its events say */
  const writeSkill = (): void => {
    const path = join(
      gate.repo.gitroot,
      '.agent/repo=.this/role=any/skills/say.hello.sh',
    );
    writeFileSync(
      path,
      [
        '#!/usr/bin/env bash',
        'all=$(cat)',
        `printf '%s\\n' "$all" | grep -o '"exid":"[^"]*"' | cut -d'"' -f4 | paste -sd' ' >> said`,
        'case "$all" in',
        '  *never*) exit 2 ;;',
        '  *bad*) [ -e mended ] || exit 1 ;;',
        '  *slow*) sleep 5 ;;',
        '  *huge*) head -c 200M /dev/zero | tail -c 200M > /dev/null ;;',
        '  *write*) dd if=/dev/zero of="$RHACHET_MECH_DIR/own" bs=64k count=16 status=none ;;',
        'esac',
        '',
      ].join('\n'),
    );
    chmodSync(path, 0o755);
  };
  beforeAll(() => {
    process.env = { ...envWas, ...gate.env };
    process.chdir(gate.repo.gitroot);
    putUnits([TRIGG8]);
    writeSkill();
  });
  afterAll(() => {
    process.chdir(cwdWas);
    process.env = envWas;
    gate.teardown();
  });

  /** one wake, by one line → its reply. `cut-short`: the power goes once it has replied, before any run */
  const wake = async (
    line: string,
    by: { at?: IsoTimeStamp; end?: 'whole' | 'cut-short' } = {},
  ): Promise<string | null> => {
    const heard: string[] = [];
    const context = {
      cli: gate.repo.context,
      places: placesOf(),
      getNow: () => by.at ?? now(),
      tell: () => {},
    };
    const run = async (pair: Parameters<typeof execMechSockPairOwed>[0]) =>
      by.end === 'cut-short'
        ? ('neither' as const)
        : execMechSockPairOwed(pair, context);
    await execMechSockWake(
      { trigg: SOCK },
      {
        ...context,
        conn: {
          getLine: async () => line,
          say: (reply) => heard.push(reply),
          close: () => {},
        },
        start: { here: run, apart: run },
      },
    );
    return heard.join('\n');
  };
  const ref = () => ({
    tree: placesOf().tree.tree,
    trigg: 'sock://github.events' as const,
    clone: null,
  });
  return {
    gate,
    wake,
    putUnits,
    ref,

    /** each batch that the skill was handed */
    said: (): string[] =>
      (getFileContentOrNull({ path: join(gate.repo.gitroot, 'said') }) ?? '')
        .split('\n')
        .filter((line) => line !== ''),

    /** what became of an event, at the one trigg: `kept 1 exit 1` */
    statusOf: (exid: string, trigg8 = TRIGG8): string | null => {
      const at = daoMechSockEvent.get.one({ ...ref(), exid })?.triggs[trigg8];
      return at ? `${at.status} ${at.tries} ${at.cause ?? '-'}` : null;
    },
    countOpen: () => daoMechSockEvent.get.open(ref()).events.length,

    /** what each invocation so far was struck for, the oldest first; null where it wasn't */
    strikes: (): (string | null)[] =>
      [...gate.getAllRecords(), ...gate.getAllRecordsOwed()].flatMap(
        ({ strike }) => [strike && 'key' in strike ? strike.key : null],
      ),
    refused: () =>
      gate
        .getAllLedgerRecords()
        .flatMap((record) =>
          record.kind === 'event-refused' ? [record.cause] : [],
        ),
  };
};

describe('execMechSockWake', () => {
  given('[case1] a sock whose skill takes one event at a time', () => {
    const sock = useSock('sock-wake');

    when('[t0] an event comes, and the same one again', () => {
      const sent = useThen('it is sent twice', async () => {
        const first = await sock.wake(asEvent('gh:1'));
        const kept = {
          said: sock.said(),
          status: sock.statusOf('gh:1'),
          open: sock.countOpen(),
        };
        const again = await sock.wake(asEvent('gh:1'));
        return { first, kept, again, runs: sock.said().length };
      });

      then('it is kept, and its skill has it once', () => {
        expect(sent.first).toEqual('{"kept":"gh:1"}');
        expect(sent.kept.said).toEqual(['gh:1']);
        expect(sent.kept.status).toEqual('served 0 -');
        expect(sent.kept.open).toEqual(0);
      });
      then('the same one again is a repeat, and runs naught', () => {
        expect(sent.again).toEqual('{"repeat":"gh:1"}');
        expect(sent.runs).toEqual(1);
      });
    });

    when('[t1] a line is no whole event', () => {
      then('it is refused, and on record', async () => {
        expect(await sock.wake('{"exid":"gh:x"}')).toEqual(
          '{"refused":"no-body"}',
        );
        expect(await sock.wake('hello')).toEqual('{"refused":"no-exid"}');
        expect(sock.refused()).toEqual(['no-body', 'no-exid']);
      });
    });

    when('[t2] an event fails, and more come after it', () => {
      then(
        'it has one try a wake, and is given up on at the third',
        async () => {
          await sock.wake(asEvent('gh:bad'));
          expect(sock.statusOf('gh:bad')).toEqual('kept 1 exit 1');
          await sock.wake(asEvent('gh:2'));
          expect(sock.statusOf('gh:bad')).toEqual('kept 2 exit 1');
          expect(sock.statusOf('gh:2')).toEqual('served 0 -');
          await sock.wake('');
          expect(sock.statusOf('gh:bad')).toEqual('failed 3 exit 1');
          expect(sock.countOpen()).toEqual(1);
          const runs = sock.said().length;
          expect(await sock.wake('')).toEqual('heard');
          expect(sock.said()).toHaveLength(runs);
        },
      );
    });

    when('[t3] a skill says that no try will do', () => {
      then('it is given up on at once', async () => {
        await sock.wake(asEvent('gh:never'));
        expect(sock.statusOf('gh:never')).toEqual('failed 1 exit 2');
      });
    });

    when('[t4] a place frees, and naught waits for one', () => {
      then('a bad try gets no second go', async () => {
        await sock.wake(asEvent('gh:bad2'));
        const runs = sock.said().length;
        expect(await sock.wake(`room ${TRIGG8}`)).toEqual('heard');
        expect(sock.said()).toHaveLength(runs);
      });
    });

    when('[t5] its declaration is out of view for a while', () => {
      then('an event is kept, and runs once it is back', async () => {
        sock.gate.repo.put('own', null);
        expect(await sock.wake(asEvent('gh:3'))).toEqual('{"kept":"gh:3"}');
        expect(sock.statusOf('gh:3')).toEqual('kept 0 unseen');
        sock.gate.repo.put('own', asFile({}));
        await sock.wake('');
        expect(sock.statusOf('gh:3')).toEqual('served 0 -');
      });
    });

    when('[t6] its trigg goes as an event waits', () => {
      then('that one is given up on, and no new one is taken', async () => {
        sock.gate.repo.put('own', null);
        await sock.wake(asEvent('gh:4'));
        sock.gate.repo.put('own', asFile({}));
        sock.putUnits(['bbbbbbbb']);
        await sock.wake('');
        expect(sock.statusOf('gh:4')).toEqual('failed 0 trigg-gone');
        expect(sock.refused().at(-1)).toEqual('trigg-gone');
        sock.putUnits([]);
        expect(await sock.wake(asEvent('gh:5'))).toEqual(
          '{"refused":"no-sock"}',
        );
      });
    });
  });

  given('[case2] a sock whose skill takes many at once, by a filter', () => {
    const sock = useSock('sock-batch', { limit: 100, filter: '^review' });

    when('[t0] one of a different kind comes, or one with none', () => {
      then('the first is let go, the second refused', async () => {
        expect(await sock.wake(asEvent('gh:c', { kind: 'check' }))).toEqual(
          '{"filtered":"gh:c"}',
        );
        expect(sock.statusOf('gh:c')).toEqual(null);
        expect(await sock.wake(asEvent('gh:n'))).toEqual(
          '{"refused":"no-kind"}',
        );
      });
    });

    when('[t1] a bad one is among twelve that waited', () => {
      then('it alone spends a try, and each other is served', async () => {
        // kept as its declaration was out of view, so that one wake has them all
        sock.gate.repo.put('own', null);
        const exids = Array.from({ length: 12 }, (_, n) =>
          n === 7 ? 'gh:bad' : `gh:${n}`,
        );
        for (const exid of exids)
          await sock.wake(asEvent(exid, { kind: 'review' }));
        sock.gate.repo.put('own', asFile({ limit: 100, filter: '^review' }));
        await sock.wake('');
        expect(sock.said()[0]).toEqual(exids.join(' '));
        expect(sock.statusOf('gh:bad')).toEqual('kept 1 exit 1');
        for (const exid of exids.filter((one) => one !== 'gh:bad'))
          expect(sock.statusOf(exid)).toEqual('served 0 -');
      });
    });

    when('[t2] its filter is narrowed as an event waits', () => {
      then('the event is let go, and never run', async () => {
        const narrow = asFile({ limit: 100, filter: '^review.done$' });
        sock.gate.repo.put('own', narrow);
        sock.putUnits([TRIGG8], { filter: '^review.done$' });
        const runs = sock.said().length;
        await sock.wake('');
        expect(sock.statusOf('gh:bad')).toEqual(null);
        expect(sock.said()).toHaveLength(runs);
        expect(sock.countOpen()).toEqual(0);
      });
    });
  });

  given('[case3] a skill that may have one invocation at a time', () => {
    const sock = useSock('sock-width', {
      budget: "{ proc: { width: 'TASK 1' } }",
    });
    const startPeer = (name: string) => {
      const { gate } = sock;
      const go = join(gate.repo.gitroot, `${name}.go`);
      const up = join(gate.repo.gitroot, `${name}.up`);
      const { said } = gate.start({
        trigg: SOCK,
        invoke: 'rhx say.hello',
        flags: [
          ...['--role', '.this/any', '--trigg8', 'cccccccc'],
          ...['--clone', '0b5e55ed-0000-4000-8000-000000000000'],
        ],
        does: `echo > '${up}'; until [ -e '${go}' ]; do sleep 0.05; done`,
      });
      return {
        isUp: () => getUntilSo(() => existsSync(up)),
        end: async () => {
          writeFileSync(go, '');
          await said;
        },
      };
    };

    when('[t0] its one place is taken', () => {
      then('an event waits, by its name there, and spends no try', async () => {
        const peer = startPeer('first');
        await peer.isUp();
        expect(await sock.wake(asEvent('gh:1'))).toEqual('{"kept":"gh:1"}');
        expect(sock.statusOf('gh:1')).toEqual('kept 0 skill-full');
        const runtime = sock.gate.runtimeOfTree;
        const names = daoMechRoomWanted.get.all({ runtime });
        expect(names).toHaveLength(1);
        expect(names[0]?.trigg8).toEqual(TRIGG8);

        // a second look finds none either, and starts naught for it
        const asked = sock.gate
          .getAllLedgerRecords()
          .filter(({ kind }) => kind === 'invocation').length;
        await sock.wake(`room ${TRIGG8}`);
        expect(
          sock.gate
            .getAllLedgerRecords()
            .filter(({ kind }) => kind === 'invocation'),
        ).toHaveLength(asked);
        expect(daoMechRoomWanted.get.all({ runtime })).toHaveLength(1);

        // and it runs once that place is free
        await peer.end();
        await sock.wake(`room ${TRIGG8}`);
        expect(sock.statusOf('gh:1')).toEqual('served 0 -');
        expect(daoMechRoomWanted.get.all({ runtime })).toEqual([]);
      });
    });
  });

  given('[case4] an invocation that outlives its wake', () => {
    const sock = useSock('sock-outlives');

    when('[t0] one more event comes as it is alive', () => {
      then('it waits for that very one', async () => {
        const { gate } = sock;
        const go = join(gate.repo.gitroot, 'go');
        const up = join(gate.repo.gitroot, 'up');
        const { said } = gate.start({
          skill: HELLO,
          trigg: SOCK,
          invoke: 'rhx say.hello',
          flags: ['--role', '.this/any', '--trigg8', TRIGG8],
          does: `echo > '${up}'; until [ -e '${go}' ]; do sleep 0.05; done`,
        });
        await getUntilSo(() => existsSync(up));
        await sock.wake(asEvent('gh:1'));
        expect(sock.statusOf('gh:1')).toEqual('kept 0 last-invocation-alive');
        const [name] = daoMechRoomWanted.get.all({
          runtime: gate.runtimeOfTree,
        });
        expect(name?.invocation).toMatch(/^[0-9a-f]{8}-\d+-\d+$/);

        writeFileSync(go, '');
        await said;
        await sock.wake(`room ${TRIGG8}`);
        expect(sock.statusOf('gh:1')).toEqual('served 0 -');
      });
    });
  });

  given('[case5] more events than a sock takes', () => {
    const sock = useSock('sock-most', { limit: 100 });

    // out of view, its skill has none of them, and each waits
    beforeAll(() => sock.gate.repo.put('own', null));

    when('[t0] 120 have come this minute', () => {
      then(
        'one more is refused, no one is struck, and it may come a minute later',
        async () => {
          const at = now();
          for (let n = 0; n < 120; n++)
            expect(await sock.wake(asEvent(`gh:${n}`), { at })).toEqual(
              `{"kept":"gh:${n}"}`,
            );
          expect(await sock.wake(asEvent('gh:more'), { at })).toEqual(
            '{"refused":"too-many"}',
          );
          expect(sock.refused()).toEqual(['too-many']);
          expect(sock.strikes()).toEqual([]);
          expect(sock.statusOf('gh:more')).toEqual(null);
          expect(sock.countOpen()).toEqual(120);
          const later = addDuration(at, 'PT1M');
          expect(await sock.wake(asEvent('gh:more'), { at: later })).toEqual(
            '{"kept":"gh:more"}',
          );
        },
      );
    });

    when('[t1] those that wait have all the size there is', () => {
      then('one more is refused, and none that was kept is lost', async () => {
        const countBefore = sock.countOpen();
        const body = 'x'.repeat(250 * 1024);
        const kept: string[] = [];
        let reply: string | null = null;
        while (kept.length < 60) {
          const exid = `gh:large-${kept.length}`;
          reply = await sock.wake(asEvent(exid, { body }), {
            at: addDuration(now(), 'PT10M'),
          });
          if (reply !== `{"kept":"${exid}"}`) break;
          kept.push(exid);
        }
        expect(reply).toEqual('{"refused":"sock-full"}');
        expect(kept.length).toBeGreaterThan(30);
        expect(sock.refused().at(-1)).toEqual('sock-full');
        expect(sock.countOpen()).toEqual(countBefore + kept.length);
        for (const exid of kept)
          expect(sock.statusOf(exid)).toEqual('kept 0 unseen');

        // a small one still fits, so what is full is the size, and not the sock for good
        expect(await sock.wake(asEvent('gh:small'))).toEqual(
          '{"kept":"gh:small"}',
        );
      });
    });
  });

  given('[case6] an event whose record went by its age', () => {
    const sock = useSock('sock-aged');

    when('[t0] it is sent again', () => {
      then('it is new, and runs', async () => {
        await sock.wake(asEvent('gh:1'));
        expect(sock.statusOf('gh:1')).toEqual('served 0 -');
        const at = addDuration(now(), 'P31D');
        await sock.wake(asEvent('gh:2'), { at });
        expect(sock.statusOf('gh:1')).toEqual(null);
        expect(await sock.wake(asEvent('gh:1'), { at })).toEqual(
          '{"kept":"gh:1"}',
        );
        expect(sock.said()).toEqual(['gh:1', 'gh:2', 'gh:1']);
      });
    });

    when('[t1] it was for a clone that is sent no more', () => {
      then('the wake of a peer lets go of it, and of none owed', async () => {
        const clone = 'c1c1c1c1-0000-4000-8000-000000000000';
        const { tree, trigg } = sock.ref();
        for (const [exid, status] of [
          ['gh:done', 'served'],
          ['gh:owed', 'kept'],
        ] as const)
          daoMechSockEvent.set.upsert({
            tree,
            event: genSampleMechSockEvent({
              ...{ exid, status, trigg8: TRIGG8, of: { clone } },
            }),
          });
        await sock.wake(asEvent('gh:3'), { at: addDuration(now(), 'P33D') });
        const exids = daoMechSockEvent.get
          .all({ tree, trigg, clone })
          .flatMap(({ exid }) => [exid]);
        expect(exids).toEqual(['gh:owed']);
      });
    });

    when('[t2] a new one comes as an old one is to go', () => {
      then('the new one runs first', async () => {
        await sock.wake(asEvent('gh:old'));
        const [old] = daoMechSockEvent.get.files(sock.ref());
        const path = old?.path ?? '';
        expect(existsSync(path)).toEqual(true);
        writeFileSync(
          join(
            sock.gate.repo.gitroot,
            '.agent/repo=.this/role=any/skills/say.hello.sh',
          ),
          `#!/usr/bin/env bash\n[ -e '${path}' ] && echo old-there >> said\nexit 0\n`,
        );
        const at = addDuration(now(), 'P70D');
        await sock.wake(asEvent('gh:4'), { at });
        expect(sock.said().at(-1)).toEqual('old-there');
        expect(existsSync(path)).toEqual(false);
      });
    });
  });

  given('[case7] an event whose wake is cut short after its reply', () => {
    const sock = useSock('sock-cut-short');

    when('[t0] the box is back, and an init asks its sock', () => {
      then('it runs, once', async () => {
        const said = await sock.wake(asEvent('gh:1'), { end: 'cut-short' });
        expect(said).toEqual('{"kept":"gh:1"}');
        expect(sock.said()).toEqual([]);
        expect(sock.statusOf('gh:1')).toEqual('kept 0 -');

        // no runtime dir outlives a boot
        rmSync(sock.gate.runtimeOfTree, { recursive: true, force: true });
        await sock.wake('');
        expect(sock.said()).toEqual(['gh:1']);
        expect(sock.statusOf('gh:1')).toEqual('served 0 -');
      });
    });

    when('[t1] its sender tries on', () => {
      then('the repeat runs it, once', async () => {
        await sock.wake(asEvent('gh:2'), { end: 'cut-short' });
        expect(sock.statusOf('gh:2')).toEqual('kept 0 -');
        for (let sends = 0; sends < 2; sends++)
          expect(await sock.wake(asEvent('gh:2'))).toEqual('{"repeat":"gh:2"}');
        expect(sock.said()).toEqual(['gh:1', 'gh:2']);
        expect(sock.statusOf('gh:2')).toEqual('served 0 -');
      });
      then('two at one instant run it once too', async () => {
        await sock.wake(asEvent('gh:3'), { end: 'cut-short' });
        await Promise.all([
          sock.wake(asEvent('gh:3')),
          sock.wake(asEvent('gh:3')),
        ]);
        expect(sock.said()).toEqual(['gh:1', 'gh:2', 'gh:3']);
        expect(sock.statusOf('gh:3')).toEqual('served 0 -');
      });
      then('a repeat of one that failed spends no try', async () => {
        await sock.wake(asEvent('gh:bad'));
        await sock.wake(asEvent('gh:bad'));
        expect(sock.statusOf('gh:bad')).toEqual('kept 1 exit 1');
      });
    });
  });

  given('[case8] an event whose invocation breaks its own budget', () => {
    const sock = useSock('sock-budget', { budget: '{ time: { wall: PT1S } }' });

    when('[t0] it does so at each try', () => {
      then('it has three, and the last alone strikes', async () => {
        await sock.wake(asEvent('gh:slow'));
        expect(sock.statusOf('gh:slow')).toEqual('kept 1 time.wall');
        await sock.wake('');
        expect(sock.statusOf('gh:slow')).toEqual('kept 2 time.wall');
        expect(sock.strikes()).toEqual([null, null]);
        await sock.wake('');
        expect(sock.statusOf('gh:slow')).toEqual('failed 3 time.wall');
        expect(sock.strikes()).toEqual([null, null, 'time.wall']);
      });
    });
  });

  given('[case9] an event whose invocation is ended by a full role', () => {
    const sock = useSock('sock-sum', {
      budget: "{ iron: { disk: { size: 'MiB 4' } } }",
      sum: "{ iron: { ram: { size: 'MiB 64' }, disk: { size: 'MiB 4' } } }",
    });

    when('[t0] others had filled it', () => {
      then(
        'it waits with all its tries, and runs once there is room',
        async () => {
          const { gate } = sock;
          const peer = await gate.invoke({
            skill: TESTDB,
            does: 'dd if=/dev/zero of="$RHACHET_MECH_DIR/peer" bs=64k count=60 status=none',
          });
          expect(peer.verdicts).toEqual(['began', 'ended']);
          await sock.wake(asEvent('gh:write'));
          expect(sock.statusOf('gh:write')).toEqual('kept 0 role-spent');
          rmSync(
            join(
              gate.repo.gitroot,
              '.agent/.cache/repo=.this/role=any/skill=use.testdb/peer',
            ),
          );
          await sock.wake('');
          expect(sock.statusOf('gh:write')).toEqual('served 0 -');
        },
      );
    });

    when('[t1] it alone had more than half of it', () => {
      then('it has three tries, and no one is struck', async () => {
        for (const word of ['kept 1', 'kept 2', 'failed 3']) {
          await sock.wake(word === 'kept 1' ? asEvent('gh:huge') : '');
          expect(sock.statusOf('gh:huge')).toEqual(`${word} role-spent`);
        }
        expect(sock.strikes().filter((key) => key !== null)).toEqual([]);
      });
    });
  });
});
