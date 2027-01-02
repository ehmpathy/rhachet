import type {
  MechBudgetFrom,
  MechBudgetKey,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asMechQuarantineDelCall } from '@src/domain.operations/mech/text/asMechQuarantineDelCall';
import type { RoleHomeRepo } from '@src/domain.operations/role/getOneRoleHomeRepo';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asMechFileOfHome } from './asMechFileOfHome';

/**
 * .what = what went wrong, as far as its cure goes
 */
export type MechFixAbout =
  | { kind: 'key'; key: MechBudgetKey; from: MechBudgetFrom }
  | { kind: 'orphan'; left: 'process' | 'socket' };

/** what makes a skill cost less, by the key it broke */
const CUTS: Record<MechBudgetKey, string> = {
  'time.wall': 'have it end sooner',
  'time.cpu': 'cut its cost',
  'iron.cpu.rate': 'cut its cost',
  'iron.ram.size':
    'have less in memory at once: stream a file, never read it whole',
  'iron.disk.size': 'write less, or delete what it is done with',
  'iron.disk.rate': 'write less',
  'proc.width': 'call it once and share the result',
  'proc.depth': 'start fewer processes at once',
};

/**
 * .what = how to cure a breach, the last branch of its message
 * .why = whoever reads it is about to do what it says. so the cost comes first, and a higher budget last,
 *   with a measured figure as its reason: a watch that says "raise it" first would be raised away
 *
 * .note = a package's role is mended in its own repo; a mod of it here is the way round till then
 * .note = where a quarantine binds, the command that lifts it is below, for once the cure is in
 */
export const asMechFixLines = (input: {
  skill: string;
  trigg: string;
  home: RoleHomeRepo;
  about: MechFixAbout;

  /** the quarantine that binds it now; null where none does */
  reach: MechQuarantineReach | null;
}): TreeNode[] => {
  const cure =
    input.about.kind === 'key'
      ? asFixOfKey({ ...input, about: input.about })
      : asFixOfOrphan({ ...input, about: input.about });
  if (!input.reach) return [cure];
  return [
    cure,
    {
      text: 'then lift the quarantine with',
      below: [asMechQuarantineDelCall({ reach: input.reach })],
    },
  ];
};

const asFixOfKey = (input: {
  skill: string;
  home: RoleHomeRepo;
  about: Extract<MechFixAbout, { kind: 'key' }>;
}): TreeNode => {
  const { home, about } = input;
  const file = asMechFileOfHome(input);
  const where = home.kind === 'here' ? '' : `in ${home.from}, `;
  const cut = `solve = ${where}${CUTS[about.key]}; see rhx roles mech cost --skill ${asWordForSkill(input)}`;
  const reason = 'and only with a measured figure as its reason';
  if (about.from === 'role.per.maximum')
    return {
      text: cut,
      below: [
        home.kind === 'here'
          ? `it is at its role's maximum already. raise ${about.key} under budget.per.maximum in ${file} last, ${reason}`
          : `it is at its role's maximum already, and that is set in ${home.from}`,
      ],
    };
  if (about.from === 'repo.per.maximum' || about.from === 'repo.trigg')
    return {
      text: cut,
      below: [
        `this repo's own limit on it is in .agent/budget.mech.yml. raise that last, ${reason}`,
      ],
    };
  if (about.from === 'role.per.default' || about.from === 'repo.per.default')
    return {
      text: cut,
      below: [
        `it has no budget of its own. give it one under \`skills\` in ${file} last, ${reason}`,
      ],
    };
  return {
    text: cut,
    below: [`raise ${about.key} in ${file} last, ${reason}`],
  };
};

const asFixOfOrphan = (input: {
  skill: string;
  trigg: string;
  home: RoleHomeRepo;
  about: Extract<MechFixAbout, { kind: 'orphan' }>;
}): TreeNode => {
  const { home, about } = input;
  const best =
    about.left === 'socket'
      ? 'where a trigg listens for it, declare a sock in the role build, and each event runs the skill'
      : 'where a trigg wakes it, declare a cron or a sock in the role build, and rhx init installs it';
  const mech = asMechOfAddress({ address: input.skill });

  // a guard may keep none up by itself, and to call a keeper is right for each hook
  const keeps: TreeNode = input.trigg.startsWith('hook://')
    ? 'if it has to live on, call a keeper from it, a skill of its own with `keeper` and a reason in its mech.yml'
    : {
        text: `if it has to live on, say why in ${asMechFileOfHome(input)}`,

        // in one line, so that it can be pasted: a tree has elbows, and yaml has none
        below:
          mech?.kind === 'skill'
            ? [
                `skills: { ${mech.skill}: { keeper: { reason: '<why it must live on>' } } }`,
              ]
            : [],
      };
  return {
    text: 'solve = end what it starts, before it ends itself',
    below: [
      ...(home.kind === 'here'
        ? []
        : [`if it isn't meant to live on, mend it in ${home.from}`]),
      best,
      keeps,
    ],
  };
};

/** a skill by its bare name; a plain command has none that a flag takes */
const asWordForSkill = (input: { skill: string }): string =>
  asMechOfAddress({ address: input.skill })?.kind === 'skill'
    ? asMechName({ address: input.skill })
    : input.skill;
