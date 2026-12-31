import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { GitOperationMidway } from '@src/infra/git/getOneGitOperationMidway';

import type { MechTriggDeclared } from './MechTriggDeclared';
import type { MechUnitKind } from './MechTriggInstalled';

/**
 * .what = what one look at a worktree shows of its crons and socks: which are declared, and who carries them
 * .why = a wake, a sync, and a stop each ask what an installed one is by now. by one look, the three never disagree
 */
export interface MechTriggsView {
  declared: MechTriggDeclared[];

  /** each role that is wanted here, and whether what it says of its mechs can be read. one that isn't here is `gone` */
  roles: { ref: RoleLinkRef; status: 'read' | 'unread' | 'none' }[];

  /** the roles that the worktree itself carries; null where the file that says so can't be read */
  tree: RoleLinkRef[] | null;

  /** each clone alive here, by its full serial, and the roles it was enrolled with */
  clones: { serial: string; roles: RoleLinkRef[] }[];

  /** what git is midway through, on a commit that no one chose; null for naught */
  git: GitOperationMidway | null;

  /** the kinds that an init was told to leave out */
  leftOut: MechUnitKind[];
}
