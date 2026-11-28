import type { MechFile } from '@src/domain.objects/MechFile';

import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join, sep } from 'node:path';
import { asMechFileOfYamlText } from './asMechFileOfYamlText';

/**
 * .what = one mech.yml found in the repo, with the role it prices
 *
 * .note = `repoSlug` is `.mods` for a mod; its lines price the role of the same slug
 * .note = `path` is relative to the repo root
 */
export interface MechFileOfRole {
  repoSlug: string;
  roleSlug: string;
  path: string;
  file: MechFile;
}

/**
 * .what = reads and parses every `.agent/repo=*\/role=*\/mech.yml` of the repo
 * .why = one read per init, shared by the hook merge, the compiled record and the report
 *
 * .note = a file the parser refuses throws its ConstraintError: init writes naught
 * .note = sorted by path, so every reader meets the files in one order
 * .note = a package role's mech.yml that resolves into `repo=.mods` (a view of a mod) is
 *   skipped: its mod's own file is read once, as the mod. a package file seen through a
 *   symlinked role dir or a modded view resolves into node_modules, and is read
 */
export const getAllMechFilesOfRepo = (input: {
  repoPath: string;
}): MechFileOfRole[] => {
  const agentDir = join(input.repoPath, '.agent');
  if (!existsSync(agentDir)) return [];

  const found: MechFileOfRole[] = [];
  const repoDirs = readdirSync(agentDir, { withFileTypes: true })
    .filter((entry) => entry.name.startsWith('repo='))
    .map((entry) => entry.name)
    .sort();
  for (const repoDir of repoDirs) {
    const repoDirPath = join(agentDir, repoDir);
    const roleDirs = readdirSync(repoDirPath)
      .filter((name) => name.startsWith('role='))
      .sort();
    for (const roleDir of roleDirs) {
      const filePath = join(repoDirPath, roleDir, 'mech.yml');
      if (!existsSync(filePath)) continue;
      const isViewOfMod =
        repoDir !== 'repo=.mods' &&
        realpathSync(filePath).includes(`${sep}repo=.mods${sep}`);
      if (isViewOfMod) continue;
      const path = join('.agent', repoDir, roleDir, 'mech.yml');
      found.push({
        repoSlug: repoDir.slice('repo='.length),
        roleSlug: roleDir.slice('role='.length),
        path,
        file: asMechFileOfYamlText({
          path,
          text: readFileSync(filePath, 'utf8'),
        }),
      });
    }
  }
  return found;
};
