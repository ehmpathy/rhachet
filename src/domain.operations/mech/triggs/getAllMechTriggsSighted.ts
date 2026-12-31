import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechTriggDeclared } from '@src/domain.objects/mech/MechTriggDeclared';
import type { MechTriggInstalled } from '@src/domain.objects/mech/MechTriggInstalled';
import type { MechTriggsView } from '@src/domain.objects/mech/MechTriggsView';
import type { RoleSkillFound } from '@src/domain.objects/RoleSkill';
import { discoverSkillExecutables } from '@src/domain.operations/invoke/discoverSkillExecutables';
import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import type { genMechTreePlaces } from '@src/domain.operations/mech/invocation/genMechTreePlaces';
import { getOneSkillOfInvoke } from '@src/domain.operations/mech/manifest/getOneSkillOfInvoke';

import { asMechTriggsPaired } from './asMechTriggsPaired';
import { getOneMechTriggsView } from './getOneMechTriggsView';
import { getAllMechUnitsInstalled } from './units/getAllMechUnitsInstalled';
import { getOneMechTriggSight } from './units/getOneMechTriggSight';

/**
 * .what = an installed trigg as a wake sees it: with all that it takes to run it, or with none of that
 */
export type MechTriggSighted = { installed: MechTriggInstalled } & (
  | {
      sight: 'seen';
      declared: MechTriggDeclared;

      /** what its call leads to by now, and the words that it is given */
      skill: RoleSkillFound;
      args: string[];
    }
  | { sight: 'unseen' | 'uncarried' }
);

/**
 * .what = one look at each cron and sock that a worktree has installed: by its unit, and by what its role says now
 * .why = a wake runs what the file says today, and never what the unit was made from (F276). whatever it can't
 *   be sure of, it leaves as it is
 *
 * .note = one whose call leads to no skill is `unseen` too: a typo costs a wait, and takes naught away
 */
export const getAllMechTriggsSighted = async (
  input: { tree: ReturnType<typeof genMechTreePlaces>['tree'] },
  context: ContextCli,
): Promise<{ triggs: MechTriggSighted[]; view: MechTriggsView }> => {
  const all = getAllMechUnitsInstalled(input.tree).flatMap(
    ({ triggs }) => triggs,
  );
  const mechs = await getAllMechsOfRepo({}, context);
  const view = await getOneMechTriggsView({ mechs }, context);
  const { pairs } = asMechTriggsPaired({
    installed: all,
    declared: view.declared,
  });
  const skills = discoverSkillExecutables({ repoPath: context.gitroot });
  return {
    view,
    triggs: all.flatMap((installed): MechTriggSighted[] => {
      const declared =
        pairs.find((pair) => pair.installed === installed)?.declared ?? null;
      const { word } = getOneMechTriggSight({ installed, declared, view });
      if (word === 'uncarried') return [{ installed, sight: 'uncarried' }];
      const found =
        word === 'seen' && declared
          ? getOneSkillOfInvoke({ invoke: declared.invoke, skills })
          : null;
      if (!declared || !found?.skill) return [{ installed, sight: 'unseen' }];
      const { skill, call } = found;
      return [{ installed, sight: 'seen', declared, skill, args: call.args }];
    }),
  };
};
