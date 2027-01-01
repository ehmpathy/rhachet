import { asDurationInWords } from 'iso-time';

import type { MechQuarantineMarker } from '@src/access/daos/daoMechQuarantineOrder';
import type { MechBudgetStrike } from '@src/domain.objects/mech/MechBudgetStrike';
import type { MechStamp } from '@src/domain.objects/mech/MechStamp';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechBudgetStrikeWindow } from '@src/domain.operations/mech/strike/asMechBudgetStrikeWindow';
import { asMechStrikeText } from '@src/domain.operations/mech/strike/asMechStrikeText';
import { asMechCallLines } from '@src/domain.operations/mech/text/asMechCallLines';
import { asMechFixAboutOfStrike } from '@src/domain.operations/mech/text/asMechFixAboutOfStrike';
import { asMechFixLines } from '@src/domain.operations/mech/text/asMechFixLines';
import { asMechQuarantineDelCall } from '@src/domain.operations/mech/text/asMechQuarantineDelCall';
import type { RoleHomeRepo } from '@src/domain.operations/role/getOneRoleHomeRepo';
import { asCountText } from '@src/utils/asCountText';
import { asTreeNodeLines, type TreeNode } from '@src/utils/asTreeNodeLines';

import { asMechQuarantineRefuser } from './asMechQuarantineRefuser';

/**
 * .what = what an invocation is told that a quarantine turned away: by whom, since when, why, and how to
 *   lift it
 * .why = it never started, so naught it might have printed would say so
 *
 * .note = a marker that can't be read binds all the same, and says which file it is (`[i009]`)
 */
export const asMechQuarantineRefusedText = (input: {
  skill: string;
  trigg: string;

  /** what its trigg runs, for a hook that its address names by a hash; null where no one knows it */
  call: string | null;
  tree: string;
  marker: MechQuarantineMarker;

  /** the repo its skill is mended in */
  home: RoleHomeRepo;
}): string => {
  const { skill, trigg, tree, marker, home } = input;
  const name = asMechName({ address: skill });
  const wide = marker.place.kind === 'grove';
  const reach = {
    ...(marker.reach ?? { skill, trigg, clone: null }),
    tree: wide ? null : tree,
  };
  const whose: TreeNode[] = [
    `skill = ${skill}`,
    `trigg = ${trigg}`,
    ...asMechCallLines(input),
    wide ? 'scope = grove, every worktree on this box' : `tree = ${tree}`,
    ...(reach.skill === null ? ['reach = every skill on this trigg'] : []),
    ...(reach.clone === null
      ? []
      : [
          `reach = ${asCloneAddressHuman({ slug: null, serial: reach.clone })} alone`,
        ]),
  ];
  const refused = `refused by = ${asMechQuarantineRefuser({ trigg })} · this invocation never started`;
  const lift = asMechQuarantineDelCall({ reach });
  const { order } = marker;

  // the cost to cut comes first, by the last strike, as each other message of a quarantine has it (`[g003]`)
  const strike =
    order && 'strikes' in order.grounds ? order.grounds.strikes.at(-1) : null;
  const lines = order
    ? {
        head: `✋ ConstraintError: ${name} is quarantined`,
        nodes: [
          ...whose,
          `quarantined by = ${asSetByText({ order })}`,
          refused,

          // a strike of a box is a keeper's, and such a quarantine shuts that box in the same act
          ...('strikes' in order.grounds &&
          order.grounds.strikes.some((strike) => strike.kind === 'box')
            ? ['box = shut with it · all that it kept up was ended']
            : []),
          ...asWhyNodes({
            grounds: order.grounds,
            trigg: order.trigg ?? trigg,
          }),
          ...(strike
            ? asMechFixLines({
                skill,
                trigg,
                home,
                reach,
                about: asMechFixAboutOfStrike({ strike }),
              })
            : [
                {
                  text: 'solve = cure what it says, then del with',
                  below: [lift],
                },
              ]),
        ],
      }
    : {
        head: `✋ ConstraintError: ${name} has a marker that cannot be read, so it stays quarantined`,
        nodes: [
          ...whose,
          `marker = ${marker.path}`,
          refused,
          { text: 'solve = lift it with', below: [lift] },
        ],
      };
  return [
    lines.head,
    ...asTreeNodeLines({ nodes: lines.nodes, indent: '   ' }),
    '',
  ].join('\n');
};

const asSetByText = (input: {
  order: {
    set: MechStamp;
    grounds: { strikes: MechBudgetStrike[] } | { reason: string };
  };
}): string => {
  const { set, grounds } = input.order;
  const since = `since ${set.occurredAt}`;
  if ('strikes' in grounds) return `the roles mech quarantine, ${since}`;
  const who =
    set.by.clone === null
      ? 'a person'
      : asCloneAddressHuman({ slug: null, serial: set.by.clone });
  return `${who}, by hand, ${since}`;
};

const asWhyNodes = (input: {
  grounds: { strikes: MechBudgetStrike[] } | { reason: string };
  trigg: string;
}): TreeNode[] => {
  if ('reason' in input.grounds) return [`reason = ${input.grounds.reason}`];
  const { strikes } = input.grounds;
  const window = asDurationInWords(asMechBudgetStrikeWindow(input));
  return [
    {
      text: `reason = ${asCountText({ count: strikes.length, of: 'strike' })} in ${window}`,
      below: Array.from(
        strikes,
        (strike) => `${strike.occurredAt} · ${asMechStrikeText({ strike })}`,
      ),
    },
  ];
};
