import type { MechFile } from '@src/domain.objects/MechFile';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { isErrnoEnoent } from '@src/infra/filesystem/isErrnoEnoent';

import { readdirSync, realpathSync } from 'node:fs';
import { join, sep } from 'node:path';
import {
  asMechFileOfYamlText,
  asMechParseRefusalsOfError,
  assertNoMechParseRefusals,
  type MechParseRefusal,
} from './asMechFileOfYamlText';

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
 * .note = a refused line throws a ConstraintError, after every file is read: one refusal as
 *   itself, more as one that lists each `file:line` and its fix. init writes naught
 * .note = sorted by path, so every reader meets the files in one order
 * .note = a package role's mech.yml that resolves into `repo=.mods` (a view of a mod) is
 *   skipped: its mod's own file is read once, as the mod. a package file seen through a
 *   symlinked role dir or a modded view resolves into node_modules, and is read
 */
export const getAllMechFilesOfRepo = (input: {
  repoPath: string;
}): MechFileOfRole[] => {
  const agentDir = join(input.repoPath, '.agent');
  const repoDirs = getAllDirNamesOrEmpty({ path: agentDir })
    .filter((name) => name.startsWith('repo='))
    .sort();

  // .note = deliberate mutation: `refusals` gathers each file's refused lines, so one init names
  //   every line to change across every role
  const refusals: MechParseRefusal[] = [];
  const files = repoDirs.flatMap((repoDir): MechFileOfRole[] => {
    const repoDirPath = join(agentDir, repoDir);
    const roleDirs = getAllDirNamesOrEmpty({ path: repoDirPath })
      .filter((name) => name.startsWith('role='))
      .sort();
    return roleDirs.flatMap((roleDir): MechFileOfRole[] => {
      const filePath = join(repoDirPath, roleDir, 'mech.yml');
      const text = getFileContentOrNull({ path: filePath });
      if (text === null) return [];
      const realPath = getOneRealpathOrNull({ path: filePath });
      if (realPath === null) return [];
      const isViewOfMod =
        repoDir !== 'repo=.mods' && realPath.includes(`${sep}repo=.mods${sep}`);
      if (isViewOfMod) return [];
      const path = join('.agent', repoDir, roleDir, 'mech.yml');
      const file = getOneMechFileOrRefusals({ path, text, refusals });
      if (!file) return [];
      return [
        {
          repoSlug: repoDir.slice('repo='.length),
          roleSlug: roleDir.slice('role='.length),
          path,
          file,
        },
      ];
    });
  });
  assertNoMechParseRefusals({ scope: 'mech.yml', refusals });
  return files;
};

/**
 * .what = the entry names of a dir, or none where the dir is gone
 * .note = one read, no exist probe: a dir removed between a list of its parent and this read is
 *   an absence; every errno but ENOENT throws
 */
const getAllDirNamesOrEmpty = (input: { path: string }): string[] => {
  try {
    return readdirSync(input.path);
  } catch (error) {
    if (isErrnoEnoent(error)) return [];
    throw error;
  }
};

/**
 * .what = the real path of a file, or null where it, or its link target, is gone
 * .note = every errno but ENOENT throws
 */
const getOneRealpathOrNull = (input: { path: string }): string | null => {
  try {
    return realpathSync(input.path);
  } catch (error) {
    if (isErrnoEnoent(error)) return null;
    throw error;
  }
};

/**
 * .what = parse one mech.yml; its refused lines join the list, and the file is skipped
 * .note = only a parse refusal is kept; any other error is a defect and throws
 */
const getOneMechFileOrRefusals = (input: {
  path: string;
  text: string;
  refusals: MechParseRefusal[];
}): MechFile | null => {
  try {
    return asMechFileOfYamlText({ path: input.path, text: input.text });
  } catch (error) {
    const found = asMechParseRefusalsOfError({ error });
    if (!found) throw error;
    input.refusals.push(...found);
    return null;
  }
};
