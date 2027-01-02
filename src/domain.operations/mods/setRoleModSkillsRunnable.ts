import type { RoleModPlan } from '@src/domain.objects/RoleModPlan';

import { chmodSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { asRoleResourceKind } from './asRoleResourceKind';

/** the run bit of its owner, its group, and all others */
const RUNNABLE = 0o111;

/**
 * .what = each skill file of a mod that is a program, made one that may be run
 * .why = a brain writes a file with no run bit. so a guard it mended by a mod would still not start, and would go
 *   on to deny each call, its own `chmod` too
 *
 * .note = a package's own files are made so at each link; a mod is in this repo, so git keeps its bit
 * .note = a program is a `.sh`, or a file that begins with `#!`; a table a skill reads stays as it is
 */
export const setRoleModSkillsRunnable = (input: {
  modDir: string;
  plan: RoleModPlan;
}): void => {
  for (const path of [...input.plan.shadows, ...input.plan.adds]) {
    if (asRoleResourceKind({ path }) !== 'skills') continue;
    const file = join(input.modDir, path);
    const { mode } = statSync(file);
    if ((mode & RUNNABLE) === RUNNABLE) continue;
    if (isProgram({ file })) chmodSync(file, mode | RUNNABLE);
  }
};

/**
 * .what = whether a skill file is one that is run, and not a table or a part that a skill reads
 * .why = the run bit belongs on a program alone
 */
const isProgram = (input: { file: string }): boolean =>
  input.file.endsWith('.sh') ||
  readFileSync(input.file, 'utf-8').startsWith('#!');
