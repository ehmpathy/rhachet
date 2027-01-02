import { asIsoTimeStamp } from 'iso-time';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleCloneOndisk } from '@src/.test/assets/genSampleCloneOndisk';
import { genSampleHookDispatchRule } from '@src/.test/assets/genSampleHookDispatchRule';
import { genSampleMechSockEvent } from '@src/.test/assets/genSampleMechSockEvent';
import { genSampleMechStrike } from '@src/.test/assets/genSampleMechStrike';
import {
  genSampleRepoWithMechs,
  SAMPLE_MECH_FILES,
} from '@src/.test/assets/genSampleRepoWithMechs';
import { asClockTimesMasked } from '@src/.test/infra/asClockTimesMasked';
import { genTestMechTreeDir } from '@src/.test/infra/genTestMechTreeDir';
import { useSampleMechTrees } from '@src/.test/infra/useSampleMechTrees';
import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import { daoMechNotice } from '@src/access/daos/daoMechNotice';
import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import type { MechSockEventAtTrigg } from '@src/domain.objects/mech/MechSockEventRecord';
import { getHookDispatchManifestPathOfBrainDir } from '@src/domain.operations/brains/dispatch/getHookDispatchManifestPathOfBrainDir';
import { setHookDispatchManifest } from '@src/domain.operations/brains/dispatch/setHookDispatchManifest';
import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { setMechQuarantineOrder } from '@src/domain.operations/mech/quarantine/setMechQuarantineOrder';
import { setMechQuarantineSnoozed } from '@src/domain.operations/mech/quarantine/setMechQuarantineSnoozed';
import { setMechBudgetStrike } from '@src/domain.operations/mech/strike/setMechBudgetStrike';
import { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { execMechNotices } from './execMechNotices';
import { setMechSockPairsAsked } from './setMechSockPairsAsked';

jest.setTimeout(60_000);

const HELLO = 'skill://repo=.this/role=any/skill=say.hello';
const TESTDB = 'skill://repo=.this/role=any/skill=use.testdb';
const WAX = 'skill://repo=surfschool/role=surfer/skill=wax.board';
const OTHER = 'skill://repo=surfschool/role=diver/skill=free.dive';
const HOOK = 'hook://brain.onTool';
const STOP = 'hook://brain.onStop';
const SOCK = 'sock://github.events';
const BY = { actor: null, clone: 'c0ffee00' };
const TRIGGS = [
  'triggs:',
  '  sock:',
  `    - source: rhx get ${SOCK} --output echo`,
  '      filter: null',
  '      invoke: rhx say.hello',
];
const timeAt = (at: string) => asIsoTimeStamp(`2026-12-29T${at}:00.000Z`);

describe('execMechNotices', () => {
  useSampleMechTrees({ slug: 'notices' });

  /** a worktree, whose dispatcher does with our words what the real one does */
  const useSeat = (input: { slug: string; own?: string[] }) => {
    const made = useBeforeAll(async () => {
      const repo = genSampleRepoWithMechs({
        slug: input.slug,
        files: input.own ? { own: input.own } : {},
      });
      const { dir: runtime } = genTestMechTreeDir(repo);
      const places = genMechTreePlaces({ gitroot: repo.gitroot });

      // a systemd that answers, and does naught
      const programs = genTempDir({ slug: `${input.slug}-bin` });
      writeFileSync(join(programs, 'systemctl'), '#!/bin/sh\necho 255\n');
      chmodSync(join(programs, 'systemctl'), 0o755);
      return {
        ...{ repo, places, runtime },
        tree: { ...places.tree, dir: runtime },
        path: `${programs}:/usr/bin:/bin`,
        temp: genTempDir({ slug: `${input.slug}-temp` }),
      };
    });
    afterAll(() => rmSync(made.runtime, { recursive: true, force: true }));

    /** one boot or stop, at a time of that day; and what of it could be printed */
    const tell = async (
      at: string,
      event: 'boot' | 'first' | 'later',
      printed: 'whole' | 'brain' = 'whole',
    ): Promise<{ brain: string; person: string }> => {
      const into = join(made.temp, 'x.');
      await execMechNotices(
        {
          trigg:
            event === 'boot' ? 'hook://brain.onBoot' : 'hook://brain.onStop',
          clone: null,
          payload: JSON.stringify({
            session_id: 'c1a0de00',
            stop_hook_active: event === 'later',
          }),
          into,
        },
        {
          cli: made.repo.context,
          places: made.places,
          path: made.path,
          platform: 'linux',
          manifest: null,
          getNow: () => timeAt(at),
        },
      );
      const read = (name: string): string =>
        (getFileContentOrNull({ path: `${into}${name}` }) ?? '')
          .split(made.repo.gitroot)
          .join('<tree>');
      const said = { brain: read('brain'), person: read('person') };
      const after = getFileContentOrNull({ path: `${into}after` }) ?? '';
      for (const line of after.split('\n')) {
        const [act, of = '', from = '', place = ''] = line.split('\t');
        if (act === 'rm' && (of === 'brain' || printed === 'whole'))
          rmSync(from, { force: true });
        if (act === 'mv' && of === printed) renameSync(from, place);
      }
      for (const name of readdirSync(made.temp)) rmSync(join(made.temp, name));
      return said;
    };
    const strike = (
      skill: string,
      trigg: string,
      at: string,
      clone: string | null = null,
    ) =>
      setMechBudgetStrike(
        {
          ...{ skill, trigg, clone, now: timeAt(at) },
          strike: genSampleMechStrike({ at }),
        },
        { tree: made.tree },
      );
    return { made, tell, strike };
  };

  given('[case1] a seat, one skill struck out, and one set by hand', () => {
    const seat = useSeat({ slug: 'notices-seat' });
    beforeAll(async () => {
      for (const at of ['14:00', '14:05', '14:10'])
        await seat.strike(HELLO, 'call', at);
      for (const skill of [TESTDB, OTHER])
        await setMechQuarantineOrder(
          {
            reach: { skill, trigg: null, clone: null },
            ...{ scope: 'grove', reason: 'it burns a core', by: BY },
            now: timeAt('14:11'),
          },
          { tree: seat.made.tree },
        );
    });

    // the grove is that of every case here, so what this one set in it goes with it
    afterAll(() => {
      for (const skill of [TESTDB, OTHER])
        daoMechQuarantineOrder.del({
          place: { kind: 'grove' },
          reach: { skill, trigg: null, clone: null },
        });
    });
    when('[t0] it boots', () => {
      then('both are named, and none of a role it has not', async () => {
        const { brain, person } = await seat.tell('14:20', 'boot');
        expect(person).toEqual('');
        expect(brain).toContain('⚡ 2 mechs quarantined');
        expect(brain).toContain('--scope grove');
        expect(brain).not.toContain('free.dive');
        expect(brain).not.toContain('snooze');
        expect(asClockTimesMasked(brain)).toMatchSnapshot();
      });
    });
    when('[t1] it stops, turn after turn', () => {
      then('the one by strikes is named once a turn', async () => {
        const { brain, person } = await seat.tell('14:21', 'first');
        expect(person).toEqual('');
        expect(brain).toContain('say.hello');
        expect(brain).toContain('quarantine snooze');
        expect(brain).not.toContain('use.testdb');
        expect(asClockTimesMasked(brain)).toMatchSnapshot();
        expect((await seat.tell('14:22', 'later')).brain).toEqual('');
        expect((await seat.tell('14:23', 'first')).brain).toContain(
          'say.hello',
        );
      });
    });
    when('[t2] someone is on it', () => {
      then('no stop names it till then, and a boot does', async () => {
        const pick = { skill: HELLO, trigg: 'call', clone: null };
        setMechQuarantineSnoozed(
          {
            ...{ pick, span: 'PT15M', reason: '@:mechanic is on it', by: BY },
            now: timeAt('14:30'),
          },
          { tree: seat.made.tree },
        );
        expect((await seat.tell('14:31', 'first')).brain).toEqual('');
        const { brain } = await seat.tell('14:32', 'boot');
        expect(brain).toContain('@:mechanic is on it');
        expect((await seat.tell('14:33', 'later')).brain).toEqual('');
      });
      then('as it ends, the next stop does, in that same turn', async () => {
        const { brain } = await seat.tell('14:46', 'later');
        expect(brain).toContain('say.hello');
        expect((await seat.tell('14:47', 'later')).brain).toEqual('');
      });
    });
    when('[t3] a typo lands in a manifest, within a turn', () => {
      then('the next stop tells it alone, and once', async () => {
        await seat.tell('14:50', 'first');
        seat.made.repo.put('own', ['budgit: 1']);
        const { brain } = await seat.tell('14:51', 'later');
        expect(brain).toContain('1 fault in the manifests');
        expect(brain).not.toContain('quarantined');
        expect(asClockTimesMasked(brain)).toMatchSnapshot();
        expect((await seat.tell('14:52', 'later')).brain).toEqual('');
      });
      then('once mended, and made again, it is told again', async () => {
        seat.made.repo.put('own', null);
        expect((await seat.tell('14:53', 'later')).brain).toEqual('');
        seat.made.repo.put('own', ['budgit: 1']);
        const { brain } = await seat.tell('14:54', 'later');
        expect(brain).toContain('1 fault');
        seat.made.repo.put('own', null);
      });
      then(
        'the same in a package: no one is told, for it is not theirs to mend',
        async () => {
          const { packageManifest, package: file, link } = SAMPLE_MECH_FILES;
          const { repo } = seat.made;
          const read = (path: string): string =>
            readFileSync(join(repo.gitroot, path), 'utf8');
          const before = read(packageManifest);
          repo.put('packageManifest', [
            before.trimEnd(),
            '    mech: dist/surfer/mech.yml',
          ]);
          repo.put('package', ['budgit: 1']);
          symlinkSync(join(repo.gitroot, file), join(repo.gitroot, link));
          const mechs = await getAllMechsOfRepo({}, repo.context);
          expect(mechs.faults).toMatchObject([{ owner: 'package' }]);
          for (const event of ['first', 'later', 'boot'] as const) {
            const { brain, person } = await seat.tell('14:54', event);
            expect(`${brain}${person}`).not.toContain('budgit');
            expect(`${brain}${person}`).not.toContain('fault');
          }
          rmSync(join(repo.gitroot, link));
          repo.put('package', null);
          repo.put('packageManifest', [before.trimEnd()]);
        },
      );
    });
    when(
      '[t4] it boots and stops once more, and its ledger is spied on',
      () => {
        then('neither read it, however full it may be', async () => {
          /**
           * .mock = none: each spy lets the real read go through, and only counts it
           * .why = a read of a ledger leaves no trace of its own, and a full one would make each boot slow
           * .real = daoMechLedger/index.integration.test.ts reads it as it is
           */
          const spies = [
            jest.spyOn(daoMechLedger.get, 'all'),
            jest.spyOn(daoMechLedger.get, 'one'),
          ];
          const boot = await seat.tell('14:55', 'boot');
          const stop = await seat.tell('14:56', 'first');
          expect(boot.brain).toContain('quarantined');
          expect(stop.brain).toContain('quarantined');
          for (const spy of spies) {
            expect(spy).not.toHaveBeenCalled();
            spy.mockRestore();
          }
        });
      },
    );
    when('[t5] it is over', () => {
      then('each look left one record of what it cost', async () => {
        const tasks: string[] = [];
        const { tree, tree8 } = seat.made.tree;
        await daoMechLedger.get.all(
          {
            ...{ since: timeAt('00:00'), until: timeAt('23:00') },
            scope: { kind: 'tree', tree, tree8 },
          },
          (record) => {
            if (record.kind === 'upkeep') tasks.push(record.task);
          },
        );
        expect(tasks.length).toBeGreaterThan(10);
        expect([...new Set(tasks)]).toEqual(['notices']);
      });
    });
  });

  given('[case2] notes that no one has told yet', () => {
    const seat = useSeat({ slug: 'notices-notes' });
    const getAllNotes = (): string[] =>
      daoMechNotice.get
        .all({
          place: { tree: seat.made.tree.tree, runtime: seat.made.runtime },
        })
        .flatMap(({ notice }) => [notice.kind]);
    when('[t0] a hook struck, and no invoker saw it', () => {
      then('one stop is refused with it, a later one too', async () => {
        await seat.tell('14:00', 'first');
        await seat.strike(WAX, HOOK, '14:01');
        const { brain } = await seat.tell('14:02', 'later');
        expect(brain).toContain('time.cpu');
        expect(brain).toContain(`${HOOK} · strike = 1 of 3 in 1h\n`);
        expect(asClockTimesMasked(brain)).toMatchSnapshot();
        expect(getAllNotes()).toEqual([]);
        expect((await seat.tell('14:03', 'later')).brain).toEqual('');
      });
      then('a second one is told alone, as the second of three', async () => {
        await seat.strike(WAX, HOOK, '14:04');
        const { brain } = await seat.tell('14:05', 'later');
        expect(brain).toContain(`${HOOK} · strike = 2 of 3 in 1h\n`);
        expect(brain.split('of time.cpu PT1S')).toHaveLength(2);
      });
      then(
        'of the third, the quarantine speaks, and its note goes',
        async () => {
          await seat.strike(WAX, HOOK, '14:06');
          const { brain } = await seat.tell('14:07', 'later');
          expect(brain).toContain('⚡ 1 mech quarantined');
          expect(brain).not.toContain('mech struck');
          expect(getAllNotes()).toEqual([]);
        },
      );
    });
    when('[t1] one struck on an event of a clone that has ended', () => {
      then('the next stop here tells it all the same', async () => {
        await seat.strike(WAX, SOCK, '14:07', 'dead0000');
        const { brain } = await seat.tell('14:08', 'later');
        expect(brain).toContain(`${SOCK} · strike = 1 of 3 in 1h\n`);
        expect(getAllNotes()).toEqual([]);
      });
    });
    when('[t2] a hook that its address names by a hash struck', () => {
      then(
        'the stop names its command, for as long as it is installed',
        async () => {
          const skill = 'shell://repo=.this/role=any/call=0a1b2c3d';
          const path = getHookDispatchManifestPathOfBrainDir({
            brainDir: join(seat.made.repo.gitroot, '.claude'),
          });
          const command = 'rhx roles cost --all --when hook.onStop';
          await setHookDispatchManifest({
            path,
            rules: [
              genSampleHookDispatchRule({
                event: 'Stop',
                command,
                shell: skill,
              }),
            ],
          });
          await seat.strike(skill, STOP, '14:07');
          const { brain } = await seat.tell('14:08', 'later');
          expect(brain).toContain(`the command 0a1b2c3d on ${STOP}`);
          expect(brain).toContain(`its call = ${command}`);

          rmSync(path);
          await seat.strike(skill, STOP, '14:08');
          const gone = await seat.tell('14:08', 'later');
          expect(gone.brain).toContain(`the command 0a1b2c3d on ${STOP}`);
          expect(gone.brain).not.toContain('its call');
        },
      );
    });
    when('[t3] a record was lost to a full disk', () => {
      const putNote = (): void => {
        daoMechNotice.set({
          place: { tree: seat.made.tree.tree, runtime: seat.made.runtime },
          notice: {
            ...{ kind: 'write-lost', occurredAt: timeAt('14:08') },
            ...{ skill: HELLO, text: '✋ a record of say.hello was lost\n' },
          },
        });
      };
      then('the person is told, and it goes only once printed', async () => {
        putNote();
        const waits = await seat.tell('14:09', 'first', 'brain');
        expect(waits.person).toContain('was lost');
        expect(waits.brain).not.toContain('was lost');
        expect(getAllNotes()).toEqual(['write-lost']);
        const { person } = await seat.tell('14:10', 'later');
        expect(person).toContain('was lost');
        expect(getAllNotes()).toEqual([]);
      });
      then('a clone that boots hears it, and takes it away', async () => {
        putNote();
        const { brain, person } = await seat.tell('14:11', 'boot');
        expect(brain).toContain('was lost');
        expect(person).toEqual('');
        expect(getAllNotes()).toEqual([]);
      });
    });
    when('[t4] an init failed in our own code', () => {
      then('each turn is told, till an init runs clean', async () => {
        daoMechNotice.set({
          place: { tree: seat.made.tree.tree, runtime: seat.made.runtime },
          notice: {
            ...{ kind: 'init-failed', occurredAt: timeAt('14:12') },
            text: '💥 MalfunctionError: a step of rhx init failed\n',
          },
        });
        for (const at of ['14:13', '14:14'])
          expect((await seat.tell(at, 'first')).brain).toContain('rhx init');
        expect(getAllNotes()).toEqual(['init-failed']);
      });
    });
  });

  given('[case3] a sock that no init has installed yet, and its events', () => {
    const seat = useSeat({ slug: 'notices-socks', own: TRIGGS });
    const put = (
      exid: string,
      of: Pick<MechSockEventAtTrigg, 'status' | 'cause'>,
    ): void =>
      daoMechSockEvent.set.upsert({
        tree: seat.made.tree.tree,
        event: genSampleMechSockEvent({
          ...{ exid, trigg8: '5c1f09aa', status: of.status },
          of: {
            occurredAt: timeAt('13:00'),
            observedAt: timeAt('13:00'),
            triggs: { '5c1f09aa': { ...of, tries: 3, invocation: 'i-1' } },
          },
        }),
      });
    when('[t0] it stops', () => {
      then('the trigg is told, with an init as its cure', async () => {
        const { brain } = await seat.tell('14:00', 'first');
        expect(brain).toContain('1 trigg not installed as declared');
        expect(asClockTimesMasked(brain)).toMatchSnapshot();
      });
      then('a boot tells naught of it', async () => {
        const { brain } = await seat.tell('14:01', 'boot');
        expect(brain).not.toContain('not installed');
      });
    });
    when('[t1] git is midway through a rebase', () => {
      then('it is not told, since an older commit may be here', async () => {
        const git = join(seat.made.repo.gitroot, '.git', 'rebase-merge');
        mkdirSync(git, { recursive: true });
        const { brain } = await seat.tell('14:02', 'first');
        rmSync(git, { recursive: true });
        expect(brain).not.toContain('not installed');
      });
    });
    when('[t2] an event failed, and one waits', () => {
      then('each is told, with what to do first', async () => {
        await seat.tell('14:03', 'first');
        put('gh:1', { status: 'failed', cause: 'exit 1' });
        put('gh:2', { status: 'kept', cause: 'repo-full' });
        const { brain } = await seat.tell('14:04', 'later');
        expect(brain).toContain('1 event failed');
        expect(brain).toContain('1 event not served');
        expect(asClockTimesMasked(brain)).toMatchSnapshot();
        expect((await seat.tell('14:05', 'later')).brain).toEqual('');
      });
      then('one run again that fails again is told once more', async () => {
        const ask = (): void =>
          setMechSockPairsAsked(
            { clone: null, trigg8s: ['5c1f09aa'] },
            { places: seat.made.places },
          );
        ask();
        const { brain } = await seat.tell('14:06', 'later');
        expect(brain).toContain('1 event failed');
        expect(brain).not.toContain('not served');
        ask();
        expect((await seat.tell('14:07', 'later')).brain).toEqual('');
      });
    });
    when('[t3] an event failed since its trigg is gone', () => {
      then('that is told once, by the words of whose it was', async () => {
        put('gh:1', { status: 'failed', cause: 'trigg-gone' });
        const { brain } = await seat.tell('14:08', 'first');
        expect(brain).toContain('· a trigg that is gone · for the tree');
        expect(brain).toContain('1 event failed');
        expect(brain).not.toContain('its trigg is gone');
      });
    });
  });

  given('[case3b] an event that failed, for a clone that is named', () => {
    const seat = useSeat({ slug: 'notices-socks-named', own: TRIGGS });
    const NAMED = '1a2b3c4d-0000-4000-8000-000000000001';
    beforeAll(async () => {
      await genSampleCloneOndisk({
        repoPath: seat.made.repo.gitroot,
        serial: NAMED,
        slug: 'mechanic',
      });
    });
    when('[t0] it stops', () => {
      then(
        'the clone is told by its slug, and never by its serial',
        async () => {
          await seat.tell('14:03', 'first');
          daoMechSockEvent.set.upsert({
            tree: seat.made.tree.tree,
            event: genSampleMechSockEvent({
              ...{ exid: 'gh:1', trigg8: '5c1f09aa', status: 'failed' },
              of: {
                clone: NAMED,
                occurredAt: timeAt('13:00'),
                observedAt: timeAt('13:00'),
                triggs: {
                  '5c1f09aa': {
                    ...{ status: 'failed', cause: 'exit 1', tries: 3 },
                    invocation: 'i-1',
                  },
                },
              },
            }),
          });
          const { brain } = await seat.tell('14:04', 'later');
          expect(brain).toContain('· for @:mechanic · 1 event failed');
          expect(brain).not.toContain('for @:1a2b3c4d');
        },
      );
    });
  });

  given('[case4] a look that fails', () => {
    const seat = useSeat({ slug: 'notices-fails' });
    when('[t0] what this turn was told can’t be read or written', () => {
      then('a later stop tells what goes as it is told alone', async () => {
        writeFileSync(join(seat.made.runtime, 'told'), '');
        seat.made.repo.put('own', ['budgit: 1']);
        await seat.strike(WAX, HOOK, '14:01');
        const { brain } = await seat.tell('14:02', 'later');
        expect(brain).toContain('strike = 1 of 3');
        expect(brain).not.toContain('fault');
        expect((await seat.tell('14:03', 'later')).brain).toEqual('');
      });
    });
    when('[t1] our own code fails', () => {
      then('the person is told so, and the stop goes on', async () => {
        rmSync(join(seat.made.runtime, 'told'));
        const notices = join(
          seat.made.tree.tree,
          '.agent/.cache/repo=rhachet/skill=mech/notices',
        );
        rmSync(notices, { recursive: true, force: true });
        writeFileSync(notices, '');
        const { person } = await seat.tell('14:05', 'first');
        expect(existsSync(notices)).toEqual(true);
        expect(person).toMatchSnapshot();
      });
    });
  });
});
