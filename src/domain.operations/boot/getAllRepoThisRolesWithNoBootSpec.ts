import { ConstraintError } from 'helpful-errors';

import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { RoleBootSkipped } from './BrainDirBootRender';
import { hasAughtToBoot } from './hasAughtToBoot';

/**
 * .what = each `.agent/repo=.this` role that has a brief or a skill, and no `boot.yml` that tells a brain of it
 * .why = no boot has such a role, so whoever wrote it would never learn that no clone reads it (F163)
 *
 * .note = a role with neither, one with a keyrack.yml alone say, owes no file
 */
export const getAllRepoThisRolesWithNoBootSpec = (input: {
  cwd: string;
}): RoleBootSkipped[] => {
  const dirOfRoles = join(input.cwd, '.agent', 'repo=.this');
  return getAllDirEntriesOrNone({ dir: dirOfRoles }).flatMap((name) => {
    if (!name.startsWith('role=')) return [];
    const dir = join(dirOfRoles, name);
    if (existsSync(join(dir, 'boot.yml'))) return [];

    // write only the lines of what the role has
    const linesOfBriefs = hasAughtToBoot({
      dirsOfBriefs: [join(dir, 'briefs')],
      dirsOfSkills: [],
    })
      ? ["`briefs: { ref: ['briefs/**/*.md'] }`"]
      : [];
    const linesOfSkills = hasAughtToBoot({
      dirsOfBriefs: [],
      dirsOfSkills: [join(dir, 'skills')],
    })
      ? ["`skills: { ref: ['skills/**/*.sh'] }`"]
      : [];
    const lines = [...linesOfBriefs, ...linesOfSkills];
    if (lines.length === 0) return [];

    return [
      {
        ref: { repo: '.this', role: name.slice('role='.length) },
        error: new ConstraintError('it has no boot.yml, so no clone knows it', {
          file: `.agent/repo=.this/${name}/boot.yml`,
          hint: `write it, with ${lines.join(' and ')}, then list under \`say\` only what every clone must read in full`,
        }),
      },
    ];
  });
};
