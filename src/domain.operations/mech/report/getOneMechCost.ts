import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import { ContextCli } from '@src/domain.objects/ContextCli';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asSkillAddress } from '@src/domain.operations/mech/address/asSkillAddress';
import {
  isMechPicked,
  type MechReportPick,
} from '@src/domain.operations/mech/address/isMechPicked';
import { asMechBudgetValues } from '@src/domain.operations/mech/budget/asMechBudgetValues';
import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';

import { asMechCostReport, type MechCostOfMech } from './asMechCostReport';
import { genMechCostTally } from './genMechCostTally';
import { genMechSumsTally, type MechSumNear } from './genMechSumsTally';
import type { MechReportSpan } from './getOneMechReportSpan';

/**
 * .what = what each skill cost here over a span, and how near each sum came
 */
export interface MechCost {
  mechs: MechCostOfMech[];

  /** each role's that has a mech above, then the repo's; one with no sum and no figure isn't there */
  sums: MechSumNear[];
}

/**
 * .what = the ledger of a span, beside the budgets of this repo as they are now
 * .why = a budget is judged by what was used, whichever budget was in force back then
 *
 * .note = `--scope grove` reads every worktree's records, and has this repo's budgets beside them: the box
 *   has no one budget. outside a repo there is none at all
 * .note = the sums are read off every invocation of the span, a pick or none: a sum is of all in it
 */
export const getOneMechCost = async (
  input: {
    span: MechReportSpan;
    pick: MechReportPick;

    /** null for every worktree on the box */
    tree: { tree: string; tree8: string } | null;
  },
  context: { gitroot: string; repo: 'here' | 'none' },
): Promise<MechCost> => {
  const { span, pick, tree } = input;
  const { gitroot } = context;
  const costs = genMechCostTally();
  const sums = genMechSumsTally({ tree });
  await daoMechLedger.get.all(
    {
      since: span.since,
      until: span.until,
      tree: tree && { path: tree.tree, tree8: tree.tree8 },
      reach: 'own-or-sums',
    },
    (record) => {
      sums.add(record);
      if (!('invoked' in record) || !record.invoked) return;
      if (tree && record.tree !== tree.tree && record.tree !== tree.tree8)
        return;
      if (!('trigg' in record.invoked)) return;
      if (isMechPicked({ pick, invoked: record.invoked })) costs.add(record);
    },
  );

  // the budgets as they are now
  const mechsHere =
    context.repo === 'none'
      ? null
      : await getAllMechsOfRepo({}, new ContextCli({ cwd: gitroot, gitroot }));
  const roles = mechsHere?.roles ?? [];
  const mechs = asMechCostReport({
    tallied: costs.get(),
    chosen: mechsHere?.chosen ?? [],
    keepers: roles.flatMap(({ mechs: { skills, commands } }) => [
      ...skills.flatMap((one) =>
        one.keeper
          ? [
              {
                skill: asSkillAddress({
                  repo: one.repo,
                  role: one.role,
                  skill: one.slug,
                }),
                reason: one.keeper.reason,
              },
            ]
          : [],
      ),
      ...commands.flatMap((one) =>
        one.keeper ? [{ skill: one.address, reason: one.keeper.reason }] : [],
      ),
    ]),
  });

  // the sums of each role told of, and of the repo
  const refs = new Set(
    [
      ...mechs.flatMap(({ skill }) => {
        const mech = asMechOfAddress({ address: skill });
        return mech ? [mech] : [];
      }),
      ...(pick.role ? [pick.role] : []),
    ].flatMap(({ repo, role }) => [`${repo}/${role}`]),
  );
  const asked = [
    ...[...refs].flatMap((of) => {
      const role = roles.find(({ ref }) => `${ref.repo}/${ref.role}` === of);
      return [
        {
          of,
          values: asMechBudgetValues({
            budget: role?.mechs.budget.sum ?? null,
          }),
        },
      ];
    }),
    {
      of: '*',
      values: asMechBudgetValues({
        budget: mechsHere?.repoBudget.sum ?? null,
      }),
    },
  ];

  // whose dirs a disk sum totals: a skill with no disk key is in none (F321)
  const skillsWithDisk = [
    ...new Set(
      (mechsHere?.chosen ?? []).flatMap(({ mech, limits }) =>
        limits['iron.disk.size'] || limits['iron.disk.rate'] ? [mech] : [],
      ),
    ),
  ].sort();
  return {
    mechs,
    sums: asked.flatMap((one) => {
      const near = sums.get({ sums: [one], skillsWithDisk });
      return near.some(({ budget, max }) => budget !== null || max !== null)
        ? near
        : [];
    }),
  };
};
