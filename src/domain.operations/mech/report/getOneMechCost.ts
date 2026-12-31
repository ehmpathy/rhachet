import type { IsoTimeStamp } from 'iso-time';

import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import { isMechRecordInScope } from '@src/access/daos/daoMechLedger/isMechRecordInScope';
import { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechBudgetValues } from '@src/domain.objects/mech/MechBudgetKey';
import type { MechScope } from '@src/domain.objects/mech/MechScope';
import type { MechSumOwner } from '@src/domain.objects/mech/MechSumOwner';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import {
  isMechPicked,
  type MechReportPick,
} from '@src/domain.operations/mech/address/isMechPicked';
import { asMechBudgetValues } from '@src/domain.operations/mech/budget/asMechBudgetValues';
import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';

import { asMechCostReport, type MechCostOfMech } from './asMechCostReport';
import { genMechCostTally } from './genMechCostTally';
import { genMechSumsTally, type MechSumNear } from './genMechSumsTally';
import { getAllMechBoxLooks } from './getAllMechBoxLooks';
import { getAllMechKeepersOfRoles } from './getAllMechKeepersOfRoles';
import { getAllMechSumLooks } from './getAllMechSumLooks';
import type { MechReportSpan } from './getOneMechReportSpan';

/**
 * .what = what each skill cost here over a span, and how near each sum came
 */
export interface MechCost {
  mechs: MechCostOfMech[];

  /** each role's that has a mech above, then the repo's; one with no sum and no figure isn't there */
  sums: { owner: MechSumOwner; keys: MechSumNear[] }[];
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
    scope: MechScope;
    now: IsoTimeStamp;
  },
  context: { gitroot: string; repo: 'here' | 'none' },
): Promise<MechCost> => {
  const { span, pick, scope, now } = input;
  const { gitroot } = context;
  const costs = genMechCostTally();
  const sums = genMechSumsTally({ scope });
  await daoMechLedger.get.all(
    {
      since: span.since,
      until: span.until,
      scope,
      reach: 'own-or-sums',
    },
    (record) => {
      sums.add(record);
      if (!('invoked' in record) || !record.invoked) return;
      if (!isMechRecordInScope({ record, scope })) return;
      if (!('trigg' in record.invoked)) return;
      if (isMechPicked({ pick, invoked: record.invoked })) costs.add(record);
    },
  );

  // what is up goes on after its last record, so each box is looked at once more
  for (const one of getAllMechBoxLooks({ scope, now }))
    if (isMechPicked({ pick, invoked: one })) costs.addLook(one);
  for (const one of getAllMechSumLooks({ scope })) sums.addSumNow(one);

  // the budgets as they are now
  const mechsHere =
    context.repo === 'none'
      ? null
      : await getAllMechsOfRepo({}, new ContextCli({ cwd: gitroot, gitroot }));
  const roles = mechsHere?.roles ?? [];
  const mechs = asMechCostReport({
    tallied: costs.get(),
    chosen: mechsHere?.chosen ?? [],
    keepers: getAllMechKeepersOfRoles({ roles }),
    boxes: mechsHere?.boxes ?? [],
    disksUnkept: mechsHere?.disksUnkept ?? [],
  });

  // the sums of each role told of, and of the repo
  const refs = asRefsOnce([
    ...mechs.flatMap(({ skill }) => {
      const mech = asMechOfAddress({ address: skill });
      return mech ? [mech] : [];
    }),
    ...(pick.role ? [pick.role] : []),
  ]);
  const asked: { owner: MechSumOwner; values: MechBudgetValues }[] = [
    ...refs.flatMap((role): typeof asked => {
      const found = roles.find(({ ref }) => isSameRole(ref, role));
      const budget = found?.mechs.budget.sum ?? null;
      return [
        {
          owner: { kind: 'role', role },
          values: asMechBudgetValues({ budget }),
        },
      ];
    }),
    {
      owner: { kind: 'repo' },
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
    sums: asked.flatMap(({ owner, values }) => {
      const keys = sums.near({ owner, values, skillsWithDisk });
      return keys.some(({ budget, max }) => budget !== null || max !== null)
        ? [{ owner, keys }]
        : [];
    }),
  };
};

const isSameRole = (a: RoleLinkRef, b: RoleLinkRef): boolean =>
  a.repo === b.repo && a.role === b.role;

/** each role once, in the order it is first told of */
const asRefsOnce = (refs: RoleLinkRef[]): RoleLinkRef[] =>
  refs
    .filter((ref, at) => refs.findIndex((one) => isSameRole(one, ref)) === at)
    .flatMap(({ repo, role }) => [{ repo, role }]);
