import { genTempDir } from 'test-fns';

import {
  genMechTreeDir,
  type MechTreeDir,
} from '@src/domain.operations/mech/invocation/genMechTreeDir';

import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = a home of its own, and as many worktrees as asked for, each with its real runtime dir
 * .why = what is kept per worktree, per box, and in ram is told apart by where it is, so a test of it needs
 *   all three, and none of them this person's own
 */
export const useSampleMechTrees = (input: {
  slug: string;
}): {
  home: string;
  ledger: string;
  genTree: (name: string) => MechTreeDir;
} => {
  const home = genTempDir({ slug: `${input.slug}-home` });
  const homeWas = process.env.HOME;
  const trees: MechTreeDir[] = [];
  beforeAll(() => {
    process.env.HOME = home;
  });
  afterAll(() => {
    process.env.HOME = homeWas;
    for (const { dir } of trees) rmSync(dir, { recursive: true, force: true });
  });
  return {
    home,
    ledger: join(home, '.rhachet/ledger'),
    genTree: (name) => {
      const gitroot = genTempDir({ slug: `${input.slug}-${name}` });
      mkdirSync(join(gitroot, '.agent'), { recursive: true });
      const tree = genMechTreeDir({ gitroot });
      if (!tree) throw new Error('this box has no runtime dir to test in');
      trees.push(tree);
      return tree;
    },
  };
};
