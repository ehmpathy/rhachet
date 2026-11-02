import type { ContextCli } from '@src/domain.objects/ContextCli';
import { withAbsentAsNull } from '@src/infra/withAbsentAsNull';

import { readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = lists the `.this` role slugs of this repo (under .agent/repo=.this), in slug order
 * .why = a `.this` role is no package link: the repo actor record holds it, so init must
 *        tell a `.this` slug from a package slug — the counterpart to discoverLinkedRoles,
 *        which excludes .this
 *
 * .note = returns [] when .agent or repo=.this is absent. the read is the check, so a dir
 *         that vanishes mid-read reads as absent too; every other errno surfaces
 * .note = reads at the gitroot, whatever the cwd: from a subdir, a cwd read finds no `.this`
 *         dir, and the record converge would drop every recorded `.this` role as absent
 */
export const getAllRepoThisRoleSlugs = (
  _input: Record<string, never>,
  context: ContextCli,
): string[] => {
  const entries =
    withAbsentAsNull({
      read: () => readdirSync(join(context.gitroot, '.agent', 'repo=.this')),
    }) ?? [];

  return entries
    .filter((entry) => entry.startsWith('role='))
    .map((entry) => entry.replace('role=', ''))
    .sort();
};
