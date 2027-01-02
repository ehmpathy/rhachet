import { now } from 'iso-time';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleRepoWithMechs } from '@src/.test/assets/genSampleRepoWithMechs';
import { genSampleSystemdUser } from '@src/.test/infra/genSampleSystemdUser';
import { daoMechKindsLeftOut } from '@src/access/daos/daoMechKindsLeftOut';
import { asMechCachePath } from '@src/domain.operations/mech/budget/asMechCachePath';
import { asMechTreeHash } from '@src/domain.operations/mech/tree/asMechTreeHash';
import { asMechTreeLine } from '@src/domain.operations/mech/tree/asMechTreeLine';
import { getAllMechUnitsInstalled } from '@src/domain.operations/mech/triggs/units/getAllMechUnitsInstalled';
import { delAllSystemdUnits } from '@src/infra/systemd/delAllSystemdUnits';
import { getAllSystemdUnits } from '@src/infra/systemd/getAllSystemdUnits';
import { getOneSystemdUserDir } from '@src/infra/systemd/getOneSystemdUserDir';

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asMechKindsOfFlag } from './asMechKindsOfFlag';
import { asRoleMechsReadout } from './asRoleMechsReadout';
import { syncRoleMechs } from './syncRoleMechs';

// systemd reads all of this person's units at each reload, a second or more on a box at work
jest.setTimeout(120_000);

const MECHS = [
  'skills:',
  '  say.hello:',
  '    budget:',
  '      time: { wall: 20 }',
  'triggs:',
  '  cron:',
  '    - source: rhx get cron://PT1H --output echo',
  '      invoke: rhx say.hello',
  '  sock:',
  '    - source: rhx get sock://github.events --output echo',
  '      filter: null',
  '      invoke: rhx use.testdb',
];

/** a repo of its own on this person's own systemd */
const useRepo = (slug: string, own: string[] = MECHS) => {
  const made = useBeforeAll(async () => {
    const systemd = genSampleSystemdUser({ slug });
    systemd.setRuntime();
    const homeWas = process.env.HOME;
    const home = genTempDir({ slug: `${slug}-home` });
    systemd.linkUnitsInto(home);
    process.env.HOME = home;
    const repo = genSampleRepoWithMechs({ slug, files: { own } });
    mkdirSync(join(repo.gitroot, '.git'));
    return {
      ...{ systemd, homeWas, repo },
      tree8: asMechTreeHash({ path: repo.gitroot }),
    };
  });
  afterAll(async () => {
    await delAllSystemdUnits(
      {
        names: getAllSystemdUnits({ prefix: `rhachet-${made.tree8}-` }).flatMap(
          ({ name }) => [name],
        ),
      },
      { path: made.systemd.path, wait: 'PT30S' },
    );
    made.systemd.teardown([]);
    process.env.HOME = made.homeWas;
  });
  const init = async (flag: string | null = null, path = made.systemd.path) => {
    const { gitroot, context } = made.repo;
    const leftOut = daoMechKindsLeftOut.get({ tree: gitroot });
    return syncRoleMechs(
      { kinds: asMechKindsOfFlag({ flag, leftOut }) },
      { ...context, path, getNow: now },
    );
  };
  const getAllKinds = (): string[] =>
    getAllMechUnitsInstalled(made)
      .flatMap(({ kind }) => [kind])
      .sort();
  return { made, init, getAllKinds };
};

describe('syncRoleMechs', () => {
  given('[case1] a role with a cron, a sock, and one budget at fault', () => {
    const { init, getAllKinds } = useRepo('sync-mechs');

    when('[t0] an init is run', () => {
      then('both are installed, and the fault is told', async () => {
        const synced = await init();
        expect(synced.broke).toEqual([]);
        expect(getAllKinds()).toEqual(['cron', 'sock']);
        expect(synced.faults).toHaveLength(1);
        expect(asRoleMechsReadout({ synced }).join('\n')).toContain('1 fault');
      });
    });

    when('[t1] crons are left out, and then a bare init is run', () => {
      then('there is no cron, and each of the two says so', async () => {
        for (const flag of ['-crons', null]) {
          const synced = await init(flag);
          expect(getAllKinds()).toEqual(['sock']);
          expect(asRoleMechsReadout({ synced }).join('\n')).toContain(
            'crons left out, on purpose',
          );
        }
      });
    });

    when('[t2] socks are left out too, and crons are named after it', () => {
      then('neither is there, and then the cron alone is', async () => {
        await init('-socks');
        expect(getAllKinds()).toEqual([]);
        await init('crons');
        expect(getAllKinds()).toEqual(['cron']);
        await init('socks');
        expect(getAllKinds()).toEqual(['cron', 'sock']);
      });
    });
  });

  given('[case2] a flat file that can’t be written', () => {
    const { made, init, getAllKinds } = useRepo('sync-mechs-broke');

    when('[t0] an init is run', () => {
      then('that step says why, and each other is done', async () => {
        const path = asMechCachePath({
          gitroot: made.repo.gitroot,
          of: 'budgets',
        });
        rmSync(path, { force: true });
        mkdirSync(join(path, 'in-the-way'), { recursive: true });
        const synced = await init();
        expect(synced.broke.flatMap(({ step }) => [step])).toContain(
          'the budgets',
        );
        expect(getAllKinds()).toEqual(['cron', 'sock']);
      });
    });
  });

  given('[case3] a worktree that is gone, whose cron systemd keeps', () => {
    const { made, init } = useRepo('sync-mechs-gone', []);

    when('[t0] an init is run here', () => {
      then('it says why that one goes on, and is done', async () => {
        // units of the test's own, or some other suite's sweep would take this one away first
        process.env.HOME = genTempDir({ slug: 'sync-mechs-gone-units' });
        mkdirSync(getOneSystemdUserDir(), { recursive: true });
        const name = 'rhachet-5c1f09aa-1f0c9a2e.timer';
        writeFileSync(
          join(getOneSystemdUserDir(), name),
          `[Timer]\nOnCalendar=yearly\n[X-Rhachet]\n${asMechTreeLine({ tree: '/nowhere/at/all' })}\n`,
        );

        /**
         * .mock = a systemctl that refuses this one unit, and is the real one for all else
         * .why = no one can make a real systemd refuse one unit on demand
         * .real = [case1] here runs against the real systemd
         */
        const refuses = genTempDir({ slug: 'sync-mechs-refuses' });
        writeFileSync(
          join(refuses, 'systemctl'),
          `#!/bin/sh\ncase "$*" in *${name}*) echo no >&2; exit 1;; esac\nPATH='${made.systemd.path}' exec systemctl "$@"\n`,
          { mode: 0o755 },
        );
        const synced = await init(null, `${refuses}:${made.systemd.path}`);
        expect(synced.broke).toEqual([]);
        expect(synced.units?.lack).toEqual(null);
        expect(synced.unitsOfGone.lack).toEqual(
          'MalfunctionError: systemd said no, no',
        );
        const said = asRoleMechsReadout({ synced }).join('\n');
        expect(said).toContain('crons and socks of worktrees that are gone');
        expect(said).toContain('found = MalfunctionError: systemd said no');
      });
    });
  });
});
