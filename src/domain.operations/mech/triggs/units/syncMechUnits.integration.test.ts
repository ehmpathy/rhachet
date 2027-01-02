import { now } from 'iso-time';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechSockEvent } from '@src/.test/assets/genSampleMechSockEvent';
import {
  genSampleRepoWithMechs,
  SAMPLE_MECH_FILES,
} from '@src/.test/assets/genSampleRepoWithMechs';
import { genSampleSystemdUser } from '@src/.test/infra/genSampleSystemdUser';
import { daoMechKindsLeftOut } from '@src/access/daos/daoMechKindsLeftOut';
import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import { daoMechSockLink } from '@src/access/daos/daoMechSockLink';
import { asMechTreeHash } from '@src/domain.operations/mech/tree/asMechTreeHash';
import { delAllSystemdUnits } from '@src/infra/systemd/delAllSystemdUnits';
import { getAllSystemdUnits } from '@src/infra/systemd/getAllSystemdUnits';

import {
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { delMechUnitsOfGone } from './delMechUnitsOfGone';
import { getAllMechUnitsInstalled } from './getAllMechUnitsInstalled';
import { syncMechUnits } from './syncMechUnits';

// systemd reads all of this person's units at each reload, a second or more on a box at work
jest.setTimeout(120_000);

const CRON = (words = ''): string[] => [
  '    - source: rhx get cron://PT1H --output echo',
  `      invoke: rhx say.hello${words}`,
];
const SOCK = (filter = 'null'): string[] => [
  '    - source: rhx get sock://github.events --output echo',
  `      filter: ${filter}`,
  '      invoke: rhx use.testdb',
];

/** a repo of its own on this person's own systemd */
const useRepo = (slug: string) => {
  const made = useBeforeAll(async () => {
    const systemd = genSampleSystemdUser({ slug });
    systemd.setRuntime();

    // a ledger of the test's own, and not this person's
    const homeWas = process.env.HOME;
    const home = genTempDir({ slug: `${slug}-home` });
    systemd.linkUnitsInto(home);
    process.env.HOME = home;
    const repo = genSampleRepoWithMechs({ slug, files: {} });
    mkdirSync(join(repo.gitroot, '.git'));
    return {
      systemd,
      homeWas,
      repo,
      tree8: asMechTreeHash({ path: repo.gitroot }),
      put: (crons: string[], socks: string[]): void =>
        repo.put('own', [
          'triggs:',
          ...(crons.length > 0 ? ['  cron:', ...crons] : []),
          ...(socks.length > 0 ? ['  sock:', ...socks] : []),
        ]),
    };
  });
  afterAll(async () => {
    await delAllSystemdUnits(
      { names: getAllNames(made.tree8) },
      { path: made.systemd.path, wait: 'PT30S' },
    );
    made.systemd.teardown([]);
    process.env.HOME = made.homeWas;
  });
  const sync = (
    by: 'init' | 'enroll' | 'exit',
    of: { named?: ('cron' | 'sock')[]; path?: string } = {},
  ) =>
    syncMechUnits(
      { by, named: of.named ?? null },
      {
        ...made.repo.context,
        path: of.path ?? made.systemd.path,
        getNow: now,
      },
    );
  return { made, sync };
};

const getAllNames = (tree8: string): string[] =>
  getAllSystemdUnits({ prefix: `rhachet-${tree8}-` }).flatMap(({ name }) => [
    name,
  ]);
const getAllTriggs = (tree8: string) =>
  getAllMechUnitsInstalled({ tree8 }).flatMap(({ triggs }) => triggs);
const wordsOf = ({ steps }: { steps: { word: string }[] }): string[] =>
  steps.flatMap(({ word }) => [word]);

const linkOf = ({ gitroot }: { gitroot: string }): string | null =>
  daoMechSockLink.get.one({ tree: gitroot, trigg: 'sock://github.events' });

describe('syncMechUnits', () => {
  given('[case1] a role with a cron and a sock', () => {
    const { made, sync } = useRepo('units-sync');

    when('[t0] an enroll comes before any init', () => {
      then('they wait for one, and systemd isn’t asked', async () => {
        made.put(CRON(), SOCK());
        made.systemd.takeCalls();
        const synced = await sync('enroll');
        expect(wordsOf(synced)).toEqual(['wait', 'wait']);
        expect(synced).toMatchObject({ reach: null, lack: null });
        expect(made.systemd.takeCalls()).toEqual([]);
      });
    });

    when('[t1] an init does', () => {
      then('each has its unit, up and linked', async () => {
        const synced = await sync('init');
        expect(synced.lack).toEqual(null);
        expect(wordsOf(synced)).toEqual(['add', 'add']);
        const units = getAllMechUnitsInstalled(made);
        expect(
          units.flatMap(({ kind, links }) => [`${kind} ${links}`]).sort(),
        ).toEqual(['cron linked', 'sock linked']);
        for (const { file } of units)
          expect(
            made.systemd.ask(['show', '-p', 'ActiveState', '--value', file]),
          ).toEqual('active\n');
      });
      then('its sock is found by its source, and is live', async () => {
        const path = linkOf(made.repo);
        expect(path && statSync(path).isSocket()).toEqual(true);
      });
    });

    when('[t2] it is run again, by another shell', () => {
      then('naught changes, and its first PATH stays', async () => {
        const before = getAllMechUnitsInstalled(made);
        made.systemd.takeCalls();
        const path = `${genTempDir({ slug: 'other-shell' })}:${made.systemd.path}`;
        expect(wordsOf(await sync('init', { path }))).toEqual(['stay', 'stay']);
        expect(getAllMechUnitsInstalled(made)).toEqual(before);
        expect(
          made.systemd.takeCalls().filter((call) => !call.startsWith('show ')),
        ).toEqual([]);

        // by name, it is written anew
        await sync('init', { path, named: ['cron'] });
        expect(
          getAllMechUnitsInstalled(made).flatMap((unit) =>
            unit.path === path ? [unit.kind] : [],
          ),
        ).toEqual(['cron']);
      });
    });

    when('[t3] their words are edited', () => {
      then('an enroll lets them be, and an init writes both anew', async () => {
        const before = getAllTriggs(made.tree8);
        made.put(CRON(' --loud'), SOCK('{ what: review }'));
        expect(wordsOf(await sync('enroll'))).toEqual(['stay', 'stay']);
        expect(getAllTriggs(made.tree8)).toEqual(before);

        // each is the same one still, by its name
        expect(wordsOf(await sync('init'))).toEqual(['rewrite', 'rewrite']);
        const after = getAllTriggs(made.tree8);
        expect(after.flatMap(({ trigg8 }) => [trigg8])).toEqual(
          before.flatMap(({ trigg8 }) => [trigg8]),
        );
        expect(after).not.toEqual(before);
      });
    });

    when('[t4] an init comes amid a rebase that hasn’t the file', () => {
      then('each stays, and goes only once that is over', async () => {
        const midway = join(made.repo.gitroot, '.git', 'rebase-merge');
        mkdirSync(midway);
        made.repo.put('own', null);
        expect(wordsOf(await sync('init'))).toEqual(['stay', 'stay']);
        expect(getAllTriggs(made.tree8)).toHaveLength(2);
        rmSync(midway, { recursive: true });
        expect(wordsOf(await sync('init'))).toEqual(['go', 'go']);
        expect(getAllNames(made.tree8)).toEqual([]);
        expect(linkOf(made.repo)).toEqual(null);
      });
    });
  });

  given('[case2] a kind that is left out on purpose', () => {
    const { made, sync } = useRepo('units-left-out');

    when('[t0] its choice is made with both installed', () => {
      then('that kind alone goes, and a bare init keeps to it', async () => {
        made.put(CRON(), SOCK());
        await sync('init');
        daoMechKindsLeftOut.set({ tree: made.repo.gitroot, kinds: ['cron'] });
        await sync('enroll');
        expect(getAllTriggs(made.tree8)).toMatchObject([{ kind: 'sock' }]);
        await sync('init');
        expect(getAllTriggs(made.tree8)).toMatchObject([{ kind: 'sock' }]);
        expect(daoMechKindsLeftOut.get({ tree: made.repo.gitroot })).toEqual([
          'cron',
        ]);
      });
    });
  });

  given('[case3] a box with no systemd for this person', () => {
    const { made, sync } = useRepo('units-none');

    when('[t0] an init has one to install', () => {
      then('it is told, and no file is left', async () => {
        made.put(CRON(), []);
        const dir = genTempDir({ slug: 'units-none-path' });
        writeFileSync(
          join(dir, 'systemctl'),
          '#!/bin/sh\necho "Failed to connect to bus" >&2\nexit 1\n',
          { mode: 0o755 },
        );
        expect(
          await sync('init', { path: `${dir}:${made.systemd.path}` }),
        ).toMatchObject({
          steps: [{ word: 'add' }],
          reach: 'none',
          lack: 'Failed to connect to bus',
        });
        expect(getAllNames(made.tree8)).toEqual([]);
      });
    });
  });

  given('[case4] a worktree that is removed', () => {
    const { made, sync } = useRepo('units-gone');

    when('[t0] a sweep is run in some other', () => {
      then('its units go, and only once it is gone', async () => {
        made.put(CRON(), SOCK());
        await sync('init');
        const names = getAllNames(made.tree8);
        expect(names).toHaveLength(4);
        const context = { path: made.systemd.path };
        const { gone } = await delMechUnitsOfGone({}, context);
        expect(gone.filter((name) => names.includes(name))).toEqual([]);

        // one that is back by the time they would go has them all still
        const aside = `${made.repo.gitroot}.aside`;
        renameSync(made.repo.gitroot, aside);
        const back = await delMechUnitsOfGone({}, context, {
          atStep: async () => renameSync(aside, made.repo.gitroot),
        });
        expect(back.gone.filter((name) => names.includes(name))).toEqual([]);
        expect(getAllNames(made.tree8)).toEqual(names);

        renameSync(made.repo.gitroot, aside);
        try {
          const swept = await delMechUnitsOfGone({}, context);
          expect(swept.lack).toEqual(null);
          expect(names.filter((name) => !swept.gone.includes(name))).toEqual(
            [],
          );
          expect(getAllNames(made.tree8)).toEqual([]);
        } finally {
          renameSync(aside, made.repo.gitroot);
        }
      });
    });
  });

  given('[case5] a link of a role that leads nowhere for a while', () => {
    const { made, sync } = useRepo('units-dead-link');

    when('[t0] an init is run then', () => {
      then('its unit stays, since what it says can’t be read', async () => {
        const { gitroot } = made.repo;
        made.repo.put('package', [
          'triggs:',
          '  cron:',
          '    - source: rhx get cron://PT1H --output echo',
          '      invoke: rhx wax.board',
        ]);
        made.repo.put('packageManifest', [
          'slug: surfschool',
          'roles:',
          '  - slug: surfer',
          '    mech: dist/surfer/mech.yml',
        ]);
        const link = join(gitroot, SAMPLE_MECH_FILES.link);
        symlinkSync(join(gitroot, SAMPLE_MECH_FILES.package), link);
        expect(wordsOf(await sync('init'))).toEqual(['add']);

        rmSync(link);
        symlinkSync(join(gitroot, 'no-such'), link);
        expect(existsSync(link)).toEqual(false);
        expect(wordsOf(await sync('init'))).toEqual(['stay']);
        expect(getAllTriggs(made.tree8)).toHaveLength(1);
      });
    });
  });

  given('[case6] events that a sock still owes', () => {
    const { made, sync } = useRepo('units-owed');
    const put = (exid: string, trigg8: string): void => {
      const event = genSampleMechSockEvent({ exid, trigg8, status: 'kept' });
      daoMechSockEvent.genDraft({ tree: made.repo.gitroot, event }).land();
    };
    const get = (exid: string) =>
      daoMechSockEvent.get.one({
        ...{ tree: made.repo.gitroot, clone: null, exid },
        trigg: 'sock://github.events',
      });

    when('[t0] one is owed to a trigg that no unit names', () => {
      then('a clone’s exit gives it up, by its cause', async () => {
        made.put([], SOCK());
        await sync('init');
        put('gh:gone', 'aaaaaaaa');
        expect(await sync('exit')).toMatchObject({ lack: null, unheard: [] });
        expect(get('gh:gone')?.triggs).toMatchObject({
          aaaaaaaa: { status: 'failed', cause: 'trigg-gone' },
        });
      });
      then('with that one alone, an enroll asks no sock', async () => {
        expect(await sync('enroll')).toMatchObject({ lack: null, unheard: [] });
      });
    });

    when('[t1] one is owed to a trigg that is there', () => {
      then('an exit leaves it be, and an enroll asks its sock', async () => {
        const [sock] = getAllTriggs(made.tree8);
        const trigg8 = sock?.trigg8 ?? '';
        put('gh:owed', trigg8);
        expect(await sync('exit')).toMatchObject({ lack: null, unheard: [] });

        // this repo has no rhachet of its own, so no one is there to answer
        expect(await sync('enroll')).toMatchObject({
          lack: null,
          unheard: ['sock://github.events'],
        });
        expect(get('gh:owed')?.triggs[trigg8]?.status).toEqual('kept');
      });
    });
  });
});
