import type { MechQuarantineMarker } from '@src/access/daos/daoMechQuarantineOrder';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechCallLines } from '@src/domain.operations/mech/text/asMechCallLines';
import { asMechFixAboutOfStrike } from '@src/domain.operations/mech/text/asMechFixAboutOfStrike';
import { asMechFixLines } from '@src/domain.operations/mech/text/asMechFixLines';
import { asMechQuarantineLiftNode } from '@src/domain.operations/mech/text/asMechQuarantineLiftNode';
import type { RoleHomeRepo } from '@src/domain.operations/role/getOneRoleHomeRepo';
import { asTreeNodeLines, type TreeNode } from '@src/utils/asTreeNodeLines';

import { asMechQuarantineReasonNode } from './asMechQuarantineReasonNode';
import { asMechQuarantineRefuser } from './asMechQuarantineRefuser';
import { asMechQuarantineSetByText } from './asMechQuarantineSetByText';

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
  const { order } = marker;
  const lift = asMechQuarantineLiftNode({
    reach,
    reason: order ? 'known' : 'unread',
  });
  const solve = { ...lift, text: `solve = ${lift.text}` };

  // the cost to cut comes first, by the last strike, as each other message of a quarantine has it (`[g003]`)
  const strike =
    order && 'strikes' in order.grounds ? order.grounds.strikes.at(-1) : null;
  const lines = order
    ? {
        head: `✋ ConstraintError: ${name} is quarantined`,
        nodes: [
          ...whose,
          `quarantined by = ${asMechQuarantineSetByText({ order })}`,
          refused,

          // a strike of a box is a keeper's, and such a quarantine shuts that box in the same act
          ...('strikes' in order.grounds &&
          order.grounds.strikes.some((strike) => strike.kind === 'box')
            ? ['box = shut with it · all that it kept up was ended']
            : []),
          asMechQuarantineReasonNode({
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
            : [solve]),
        ],
      }
    : {
        head: `✋ ConstraintError: ${name} has a marker that cannot be read, so it stays quarantined`,
        nodes: [...whose, `marker = ${marker.path}`, refused, solve],
      };
  return [
    lines.head,
    ...asTreeNodeLines({ nodes: lines.nodes, indent: '   ' }),
    '',
  ].join('\n');
};
