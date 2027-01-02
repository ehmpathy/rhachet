import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';

import { join } from 'node:path';
import type { MechSource } from './asMechBudgetsText';
import { getOneMechSourceStat } from './getOneMechSourceStat';

/**
 * .what = the dir of each role's skills, as it is now, there or not
 * .why = a manifest may name a skill whose file isn't there yet, and no manifest changes as it lands. so a compile
 *   that met such a name is to be done anew then
 *
 * .note = for a compile that met one alone: else each skill that someone adds would cost a compile for naught
 * .note = by the top of each dir. one that lands in a dir below is seen by the next init
 */
export const getAllMechSourcesOfSkills = (input: {
  gitroot: string;
  refs: RoleLinkRef[];
}): MechSource[] =>
  Array.from(input.refs, ({ repo, role }): MechSource => {
    const path = join('.agent', `repo=${repo}`, `role=${role}`, 'skills');
    const stat = getOneMechSourceStat({ path: join(input.gitroot, path) });

    // the flat file has a line for a file that isn't there, and none for a dir
    return { path, kind: stat ? 'dir' : 'file', stat };
  });
