import { now } from 'iso-time';
import { genTempDir } from 'test-fns';

import { genSampleRepoWithMechs } from '@src/.test/assets/genSampleRepoWithMechs';
import { daoKeeperBox } from '@src/access/daos/daoKeeperBox';
import { KeeperBox } from '@src/domain.objects/mech/KeeperBox';
import type { MechBoxCompiled } from '@src/domain.operations/mech/budget/asMechSlicesOfBudgetsText';
import { getAllMechSlicesCompiled } from '@src/domain.operations/mech/budget/getAllMechSlicesCompiled';
import { setMechBudgetsFile } from '@src/domain.operations/mech/budget/setMechBudgetsFile';
import {
  type ContextKeeper,
  genContextKeeper,
} from '@src/domain.operations/mech/keepers/genContextKeeper';
import { genMechSlice } from '@src/domain.operations/mech/sum/genMechSlice';
import { getTextOfCgroup } from '@src/infra/cgroup/getTextOfCgroup';
import { setCgroupEnded } from '@src/infra/cgroup/setCgroupEnded';

import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { genSampleSystemdUser } from './genSampleSystemdUser';
import { getUntilSo } from './getUntilSo';

/** the keeper of the sample repo */
export const TESTDB = 'skill://repo=.this/role=any/skill=use.testdb';

/**
 * .what = a repo with one keeper, whose box is a real slice of this person's own systemd, and a home whose
 *   ledger is the test's own
 * .why = what a box does as it breaks, and as it is shut, is systemd's and the kernel's to say
 *
 * .note = `teardown` ends what is in it, and takes its mask and its drop-ins away
 */
export const genSampleKeeperBox = (input: {
  slug: string;
  budget: { ram: string; depth: string };
}) => {
  const { slug, budget } = input;
  const systemd = genSampleSystemdUser({ slug });
  const repo = genSampleRepoWithMechs({
    slug,
    files: {
      own: [
        'skills:',
        '  use.testdb:',
        '    keeper:',
        '      reason: tests in later turns share one postgres',
        '    budget:',
        '      iron:',
        '        ram:',
        `          size: ${budget.ram}`,
        '      proc:',
        `        depth: ${budget.depth}`,
      ],
    },
  });

  // the units go where this person's systemd looks for them, and all else in a home of the test's own
  const homeReal = process.env.HOME ?? '';
  const units = join(homeReal, '.config/systemd/user');
  const home = genTempDir({ slug: `${slug}-home` });
  mkdirSync(units, { recursive: true });
  mkdirSync(join(home, '.config/systemd'), { recursive: true });
  symlinkSync(units, join(home, '.config/systemd/user'));

  let made: { box: MechBoxCompiled; context: ContextKeeper } | null = null;
  const get = (): { box: MechBoxCompiled; context: ContextKeeper } => {
    if (!made) throw new Error('its setup has not run yet');
    return made;
  };
  const nodeOf = (name = ''): string =>
    join(get().context.root, get().box.node, name);

  return {
    repo,
    systemd,
    home,
    get,
    nodeOf,
    setup: async (): Promise<void> => {
      process.env.HOME = home;
      systemd.setRuntime();
      await setMechBudgetsFile({}, repo.context);
      const found = genContextKeeper(repo);
      const [box] = getAllMechSlicesCompiled(repo).boxes;
      if (!found || !box) throw new Error('this box can have no keeper');
      made = { box, context: { ...found, path: systemd.path } };
    },

    /** its slice up and capped, with no process in it */
    make: async (): Promise<void> => {
      const { box, context } = get();
      await genMechSlice(
        {
          gitroot: repo.gitroot,
          slice: box.slice,
          words: 'rhachet: a keeper of the test',
          caps: {
            'iron.ram.size': box.limits['iron.ram.size']?.value,
            'proc.depth': box.limits['proc.depth']?.value,
          },
        },
        context,
      );
      writeFileSync(join(nodeOf(), 'cgroup.subtree_control'), '+memory +pids');
    },

    /** its line, as whoever fills it writes one */
    note: (trigg: string): void => {
      const { box, context } = get();
      const { tree } = context.tree;
      const at = now();
      daoKeeperBox.set({
        tree,
        box: new KeeperBox({
          skill: box.skill,
          boot: readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim(),
          node: statSync(nodeOf()).ino,
          since: at,
          trigg,
          clone: null,
          readAt: at,
          killed: 0,
          breachAt: null,
          met: { own: 0, role: 0, repo: 0, below: 0 },
        }),
      });
    },

    /** a process in a node of its own there, as an invocation has one, up by the time this is over */
    start: async (name: string, does: string): Promise<ChildProcess> => {
      const node = nodeOf(name);
      if (!existsSync(node)) mkdirSync(node);
      const child = spawn(
        'bash',
        ['-c', `echo $$ > '${node}/cgroup.procs' && exec bash -c "$0"`, does],
        { stdio: 'ignore' },
      );
      await getUntilSo(
        () =>
          child.exitCode !== null ||
          child.signalCode !== null ||
          getTextOfCgroup({ node, file: 'cgroup.procs' }).includes(
            String(child.pid),
          ),
      );
      return child;
    },
    teardown: async (): Promise<void> => {
      if (made) {
        const { box, context } = made;
        setCgroupEnded({ node: nodeOf() });
        systemd.ask(['unmask', box.slice]);
        rmSync(context.tree.dir, { recursive: true, force: true });
        systemd.teardown([context.tree.tree8]);
      }
      process.env.HOME = homeReal;
    },
  };
};
