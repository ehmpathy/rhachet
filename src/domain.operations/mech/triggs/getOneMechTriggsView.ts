import { daoMechKindsLeftOut } from '@src/access/daos/daoMechKindsLeftOut';
import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechTriggsView } from '@src/domain.objects/mech/MechTriggsView';
import { discoverSkillExecutables } from '@src/domain.operations/invoke/discoverSkillExecutables';
import type { MechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { getOneGitOperationMidway } from '@src/infra/git/getOneGitOperationMidway';

import { asMechTriggsDeclared } from './asMechTriggsDeclared';
import { getAllMechCarriers } from './getAllMechCarriers';

/**
 * .what = one look at a worktree's crons and socks: what is declared, by files that read well or not, who carries
 *   it, and whether git stands on a commit no one chose
 * .why = what to run, what to install, and what to tell of are each worked out from this, with no disk of
 *   their own
 */
export const getOneMechTriggsView = async (
  input: { mechs: Pick<MechsOfRepo, 'roles'> },
  context: ContextCli,
): Promise<MechTriggsView> => {
  const { gitroot } = context;
  const { roles } = input.mechs;
  return {
    declared: asMechTriggsDeclared({
      roles,
      skills: discoverSkillExecutables({ repoPath: gitroot }),
    }),
    roles: roles.flatMap(({ ref, status }) => [{ ref, status }]),
    ...(await getAllMechCarriers(
      { refs: roles.flatMap(({ ref }) => [ref]) },
      context,
    )),
    git: getOneGitOperationMidway({ repoRoot: gitroot }),
    leftOut: daoMechKindsLeftOut.get({ tree: gitroot }),
  };
};
