import { now } from 'iso-time';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleCloneOndisk } from '@src/.test/assets/genSampleCloneOndisk';
import { genSampleMechSockEvent } from '@src/.test/assets/genSampleMechSockEvent';
import { genSampleRepoWithMechs } from '@src/.test/assets/genSampleRepoWithMechs';
import { genSampleSystemdUser } from '@src/.test/infra/genSampleSystemdUser';
import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import { ContextCli } from '@src/domain.objects/ContextCli';
import { setCloneIdentity } from '@src/domain.operations/clone/setCloneIdentity';
import { asMechTreeHash } from '@src/domain.operations/mech/budget/asMechTreeHash';
import { genMechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';
import { setMechQuarantineOrder } from '@src/domain.operations/mech/quarantine/setMechQuarantineOrder';
import { getHomeHash } from '@src/infra/host/getHomeHash';
import { delAllSystemdUnits } from '@src/infra/systemd/delAllSystemdUnits';
import { getAllSystemdUnits } from '@src/infra/systemd/getAllSystemdUnits';

import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAllMechUnitsInstalled } from './getAllMechUnitsInstalled';
import { syncMechUnitsOfClone } from './syncMechUnitsOfClone';

// systemd reads all of this person's units at each reload, a second or more on a box at work
jest.setTimeout(120_000);

const SURFER = { repo: 'surfschool', role: 'surfer' };
const ANY = { repo: '.this', role: 'any' };

/** a repo whose package has a role with a cron and a sock, on this person's own systemd */
const useRepo = (slug: string) => {
  const made = useBeforeAll(async () => {
    const systemd = genSampleSystemdUser({ slug });
    systemd.setRuntime();

    // a ledger of the test's own, and not this person's
    const homeWas = process.env.HOME;
    const home = genTempDir({ slug: `${slug}-home` });
    systemd.linkUnitsInto(home);
    process.env.HOME = home;
    const repo = genSampleRepoWithMechs({
      slug,
      files: {
        package: [
          'triggs:',
          '  cron:',
          '    - source: rhx get cron://PT1H --output echo',
          '      invoke: rhx wax.board',
          '  sock:',
          '    - source: rhx get sock://tide.events --output echo',
          '      filter: null',
          '      invoke: rhx wax.board',
        ],
      },
    });
    mkdirSync(join(repo.gitroot, '.git'));
    return {
      systemd,
      homeWas,
      repo,
      tree8: asMechTreeHash({ path: repo.gitroot }),
    };
  });
  afterAll(async () => {
    await delAllSystemdUnits(
      {
        names: getAllSystemdUnits({
          prefix: `rhachet-${made.tree8}-`,
        }).flatMap(({ name }) => [name]),
      },
      { path: made.systemd.path, wait: 'PT30S' },
    );
    made.systemd.teardown([]);
    process.env.HOME = made.homeWas;
  });
  return {
    made,
    sync: (
      by: 'enroll' | 'exit',
      serial: string,
      of: { path?: string; roles?: (typeof SURFER)[] } = {},
    ) =>
      syncMechUnitsOfClone(
        { by, clone: { serial, roles: of.roles ?? [ANY, SURFER] } },
        {
          ...made.repo.context,
          path: of.path ?? made.systemd.path,
          getNow: now,
        },
      ),

    /** a clone of an actor with that role, with no socket, so its brain's process says if it is alive */
    genClone: async (serial: string) => {
      const { cloneDir } = await genSampleCloneOndisk({
        repoPath: made.repo.gitroot,
        roles: ['surfschool/surfer'],
        socketEligible: false,
        serial,
        slug: null,
      });
      return {
        end: (): void =>
          setCloneIdentity({
            ...{ cloneDir, serial, slug: null, socketEligible: false },
            ...{ spawnedAt: now(), hostPidStartedAt: now() },
            hostHash: getHomeHash(),
            hostPid: spawnSync('sh', ['-c', ':']).pid,
          }),
      };
    },
    getAllCarried: (): string[] =>
      getAllMechUnitsInstalled(made).flatMap(({ kind, triggs }) =>
        triggs.flatMap(({ carrier }) => [`${kind} of a ${carrier}`]),
      ),
  };
};

const putActors = (made: {
  repo: ReturnType<typeof genSampleRepoWithMechs>;
}): void =>
  made.repo.put('actors', [
    "ambient: '@crew'",
    'actor:',
    '  - slug: crew',
    '    brain: claude',
    '    roles: [.this/any]',
    '  - slug: surfer',
    '    brain: claude',
    '    roles: [surfschool/surfer]',
  ]);

describe('syncMechUnitsOfClone', () => {
  given('[case1] a role that the worktree itself has', () => {
    const { made, sync, genClone, getAllCarried } = useRepo('units-of-tree');

    when('[t0] a clone with it comes and goes', () => {
      then(
        'its crons are an init’s to install, and no one is asked',
        async () => {
          const clone = await genClone('c1');
          made.systemd.takeCalls();
          expect(await sync('enroll', 'c1')).toEqual({ lack: null });
          clone.end();
          expect(await sync('exit', 'c1')).toEqual({ lack: null });
          expect(getAllCarried()).toEqual([]);
          expect(made.systemd.takeCalls()).toEqual([]);
        },
      );
    });

    when('[t1] one with an event owed to it is over', () => {
      then('no one is left to have that event, and it says so', async () => {
        const clone = await genClone('c2');
        const { gitroot } = made.repo;
        const trigg = 'sock://github.events';
        const owed = genSampleMechSockEvent({
          ...{ exid: 'gh:late', trigg8: '5c1f09aa', status: 'kept' },
          of: { clone: 'c2' },
        });
        daoMechSockEvent.genDraft({ tree: gitroot, event: owed }).land();
        clone.end();
        expect(await sync('exit', 'c2')).toEqual({ lack: null });
        expect(
          daoMechSockEvent.get.one({
            ...{ tree: gitroot, trigg, clone: 'c2', exid: 'gh:late' },
          })?.triggs,
        ).toMatchObject({
          '5c1f09aa': { status: 'failed', cause: 'no-recipient' },
        });
      });
    });
  });

  given('[case2] a role that only some actor has', () => {
    const { made, sync, genClone, getAllCarried } = useRepo('units-of-clone');
    const clones = useBeforeAll(async () => {
      putActors(made);
      return { a: await genClone('c1'), b: await genClone('c2') };
    });

    when('[t0] the first clone of it is up', () => {
      then('its cron and its sock are there, with no init', async () => {
        expect(await sync('enroll', 'c1')).toEqual({ lack: null });
        expect(getAllCarried().sort()).toEqual([
          'cron of a clone',
          'sock of a clone',
        ]);
      });
    });

    when('[t1] it is over while a peer of it is alive', () => {
      then('they stay, and what was set for it alone is lifted', async () => {
        const tree = genMechTreeDir(made.repo);
        if (!tree) throw new Error('this box has no runtime dir');
        for (const clone of ['c1', 'c2'])
          await setMechQuarantineOrder(
            {
              reach: { skill: null, trigg: 'hook://brain.onStop', clone },
              scope: 'tree',
              reason: 'it eats the disk',
              by: { actor: null, clone },
              now: now(),
            },
            { tree },
          );
        clones.a.end();
        expect(await sync('exit', 'c1')).toEqual({ lack: null });
        expect(getAllCarried()).toHaveLength(2);
        expect(
          daoMechQuarantineOrder.get
            .all({ place: { kind: 'tree', tree: tree.tree } })
            .flatMap(({ reach }) => [reach?.clone]),
        ).toEqual(['c2']);
      });
    });

    when('[t2] the last one is over', () => {
      then('they go with it', async () => {
        clones.b.end();
        expect(await sync('exit', 'c2')).toEqual({ lack: null });
        expect(getAllCarried()).toEqual([]);
      });
    });
  });

  given('[case3] a box with no systemd for this person', () => {
    const { made, sync, genClone, getAllCarried } = useRepo('units-of-none');

    when('[t0] a clone brings a cron', () => {
      then('it is told why, and no error is thrown', async () => {
        putActors(made);
        await genClone('c1');
        const dir = genTempDir({ slug: 'units-of-none-path' });
        writeFileSync(
          join(dir, 'systemctl'),
          '#!/bin/sh\necho "Failed to connect to bus" >&2\nexit 1\n',
          { mode: 0o755 },
        );
        const path = `${dir}:${made.systemd.path}`;
        expect(await sync('enroll', 'c1', { path })).toEqual({
          lack: 'Failed to connect to bus',
        });
        expect(getAllCarried()).toEqual([]);
      });
    });
  });

  given('[case4] a worktree that was removed while a clone was in it', () => {
    when('[t0] that clone is over', () => {
      then('there is naught to do', async () => {
        const gitroot = join(genTempDir({ slug: 'units-of-gone' }), 'none');
        expect(
          await syncMechUnitsOfClone(
            { by: 'exit', clone: { serial: 'c1', roles: [SURFER] } },
            {
              ...new ContextCli({ cwd: gitroot, gitroot }),
              path: '',
              getNow: now,
            },
          ),
        ).toEqual({ lack: null });
      });
    });
  });
});
