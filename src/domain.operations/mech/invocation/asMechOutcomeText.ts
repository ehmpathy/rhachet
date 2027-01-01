import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import type { MechInvocationReport } from '@src/domain.objects/mech/MechInvocationRecord';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asMechCallLines } from '@src/domain.operations/mech/text/asMechCallLines';
import { asMechFigureText } from '@src/domain.operations/mech/text/asMechFigureText';
import { asMechFileOfHome } from '@src/domain.operations/mech/text/asMechFileOfHome';
import { asMechToldText } from '@src/domain.operations/mech/text/asMechToldText';
import type { RoleHomeRepo } from '@src/domain.operations/role/getOneRoleHomeRepo';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

/**
 * .what = how an invocation ended that broke naught of its own, for whoever called it: it was in the way of
 *   others, others were in its way, or it was cut short; or null where it ended by itself
 * .why = whoever called it reads that it is not at fault, and what to do now
 *
 * .note = a breach is told by `asMechBreachText`, and one that a quarantine turned away by
 *   `asMechQuarantineRefusedText`
 */
export const asMechOutcomeText = (input: {
  skill: string;
  trigg: string;

  /** what its trigg runs, for a hook that its address names by a hash; null where no one knows it */
  call: string | null;
  outcome: MechInvocationOutcome;

  /** null where it never began */
  report: MechInvocationReport | null;
  home: RoleHomeRepo;

  /** who has the room that it did not find, as branches */
  inTheWay: TreeNode[];
}): string | null => {
  const { skill, trigg, outcome, report, inTheWay } = input;
  const name = asMechName({ address: skill });
  const callLines = asMechCallLines(input);
  const mech = asMechOfAddress({ address: skill });
  const ofRole = mech ? `the role ${mech.repo}/${mech.role}` : 'its role';
  const asConstraint = (what: string, nodes: TreeNode[]): string =>
    asMechToldText({
      head: `✋ ConstraintError: ${what}`,
      skill,
      trigg,
      nodes: [...callLines, ...nodes],
    });
  const file = asMechFileOfHome(input);
  const statistics = 'rhx roles mech statistics --by skill';
  const retry = `solve = retry once fewer run, or read ${statistics} to see which fill it`;
  if (outcome.how === 'ended') return null;
  if (outcome.how === 'lost')
    return asMechToldText({
      head: `💥 MalfunctionError: ${name} is lost: its watch ended before it did`,
      skill,
      trigg,
      nodes: [...callLines, 'strike = none', 'solve = run it again'],
    });
  if (outcome.how === 'timedout')
    return asConstraint(`${name} ran past the time this hook has`, [
      'strike = none, since it broke no budget',
      `solve = have it end sooner, or give it a time.wall of its own in ${file}`,
    ]);
  if (outcome.how === 'refused') {
    if (outcome.cause === 'quarantined')
      return asConstraint(
        `${name} was refused by a quarantine that is lifted by now`,
        ['solve = run it again, since no quarantine reaches it now'],
      );
    if (outcome.cause === 'keeper-in-fence')
      return asConstraint(
        `${name} keeps a process up, so it can't be called from inside a disk budget`,
        [
          'strike = none',
          'solve = start it ahead of that, by a call of its own',
        ],
      );
    if (outcome.cause === 'unknown')
      return asConstraint(
        `${name} was refused, and this rhachet has no word for why: its gate is of another version`,
        [
          'strike = none',
          'solve = run it again. where that says the same, install rhachet anew',
        ],
      );
    const whose =
      outcome.cause === 'skill-full'
        ? name
        : outcome.cause === 'role-full'
          ? ofRole
          : 'this repo';
    return asConstraint(
      `${whose} has as many invocations live as its budget allows, so this one never started`,
      [...inTheWay, 'strike = none, since it is not at fault', retry],
    );
  }
  if (outcome.cause === 'interrupted')
    return asConstraint(`${name} was interrupted`, ['strike = none']);
  if (outcome.cause === 'box-kill')
    return asConstraint(
      `${name} stopped, since the box of what it keeps up broke its budget`,
      [
        'strike = none here, since the box has its own',
        'solve = see what is up, and how near its limits, with rhx roles skills keepers get',
      ],
    );
  if (outcome.cause === 'role-spent' || outcome.cause === 'repo-spent') {
    const sum =
      report?.around.sums?.[outcome.cause === 'role-spent' ? 'role' : 'repo'];
    const of = outcome.cause === 'role-spent' ? ofRole : 'this repo';
    const own = report?.used.iron.ram.size.max ?? null;
    const most = sum?.iron.ram.size.max ?? null;
    const figures: TreeNode[] = [
      ...(most === null
        ? []
        : [
            `budget = ${of}'s budget.sum of iron.ram.size · the most it ever had at once ${asMechFigureText({ figure: most })}`,
          ]),
      ...(own === null
        ? []
        : [
            `of that, this invocation had ${asMechFigureText({ figure: own })}`,
          ]),
    ];
    return outcome.spentBy === 'self'
      ? asConstraint(
          `${name} had more than half of the ram that ${of}'s live invocations may have together, so it was stopped`,
          [
            ...figures,
            'strike = none, since it broke no budget of its own',
            {
              text: `solve = have less in memory at once, or read ${statistics} to see which fill it`,
              below: [
                `and give it an iron.ram.size of its own in ${file}, so that it ends by that and not by the sum`,
              ],
            },
          ],
        )
      : asConstraint(
          `${of}'s live invocations passed their ram budget, so this invocation stopped`,
          [
            ...figures,
            ...inTheWay,
            `strike = none, since ${of}'s share of the box was full; this skill was not at fault`,
            retry,
          ],
        );
  }

  // a key it broke with no limit of its own on file: told by its name alone
  return asConstraint(`${name} was cancelled at its budget`, [
    `key = ${outcome.cause}`,
    `solve = cut its cost; see rhx roles mech cost`,
  ]);
};
