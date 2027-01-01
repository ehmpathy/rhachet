import { toMilliseconds } from 'iso-time';

import {
  MECH_BUDGET_KEYS,
  type MechBudgetFrom,
} from '@src/domain.objects/mech/MechBudgetKey';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asMechCallLines } from '@src/domain.operations/mech/text/asMechCallLines';
import { asMechFigureText } from '@src/domain.operations/mech/text/asMechFigureText';
import { asMechFileOfHome } from '@src/domain.operations/mech/text/asMechFileOfHome';
import { getOneRoleHomeRepo } from '@src/domain.operations/role/getOneRoleHomeRepo';
import { asCountText } from '@src/utils/asCountText';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import type { MechCostOfKey, MechCostOfMech } from './asMechCostReport';
import { asMechSumOwnerText } from './asMechSumOwnerText';
import type { MechSumNear } from './genMechSumsTally';
import type { MechCost } from './getOneMechCost';

/**
 * .what = what each skill cost, as branches: each key's budget beside what was used, what to look at, and
 *   how near each sum came
 * .why = whoever reads it is about to move a budget, so it says toward which figure
 */
export const asMechCostReadout = (
  input: { cost: MechCost },
  context: { gitroot: string },
): TreeNode[] => {
  const { mechs, sums } = input.cost;
  const unpriced = mechs.filter(({ keys }) => keys.every((key) => !key.budget));
  return [
    ...mechs.flatMap((mech) => [asNodeOfMech({ mech }, context)]),
    ...sums.flatMap((one) => [asNodeOfSums(one)]),
    ...(unpriced.length > 0
      ? [
          "no budget = no limit binds it. set one in its role's mech.yml, or in this repo's .agent/budget.mech.yml, from these figures",
        ]
      : []),
  ];
};

const asNodeOfMech = (
  input: { mech: MechCostOfMech },
  context: { gitroot: string },
): TreeNode => {
  const { mech } = input;
  const { invocations, refused, unmeasured, strikes, keys } = mech;
  const wide = Math.max(...keys.flatMap((one) => [asNameOfKey(one).length]), 0);
  return {
    text: [
      mech.skill,
      mech.trigg,
      asCountText({ count: invocations, of: 'invocation' }),
      ...(refused > 0 ? [`${refused} refused`] : []),
      ...(unmeasured > 0 ? [`${unmeasured} with no figure`] : []),
      ...(keys.every((key) => !key.budget) ? ['no budget'] : []),
      asCountText({ count: strikes, of: 'strike' }),
    ].join(' · '),
    below: [
      ...asMechCallLines({ skill: mech.skill, call: mech.invoke }),
      ...(mech.keeper ? [`keeper, since ${mech.keeper.reason}`] : []),
      ...(mech.looksNow.length > 0
        ? ['each figure of its box is with what is up now']
        : []),
      ...keys.flatMap((one) => [
        `${asNameOfKey(one).padEnd(wide)} = ${asTextOfKey(one)}`,
      ]),
      ...mech.unkept.flatMap(({ key, by }) => [
        by === 'keeper'
          ? `${key} of its package isn't kept, since keepers take no disk limit yet`
          : `this repo's ${key} limit on ${mech.trigg} doesn't bind its box, which is one for every trigg`,
      ]),
      ...asNodesOfLeft({ mech }, context),
    ],
  };
};

/** one that is of the box says so: its limits bind all that is in there together */
const asNameOfKey = (one: MechCostOfKey): string =>
  one.of === 'box' ? `${one.key}, of its box` : one.key;

/** a layer is named where it isn't the skill's own */
const LAYERS: Record<MechBudgetFrom, string> = {
  trigg: ' from its trigg',
  skill: '',
  'role.per.default': " from its role's budget.per.default",
  'repo.per.default': " from this repo's budget.per.default",
  'role.per.maximum': " from its role's budget.per.maximum",
  'repo.per.maximum': " from this repo's budget.per.maximum",
  'repo.trigg': " from this repo's limit on that trigg",
};

const asTextOfKey = (one: MechCostOfKey): string => {
  const { budget, p95, max, callout, slowed, key } = one;
  const isRate = MECH_BUDGET_KEYS[key].answer === 'spread';
  return [
    budget
      ? `budget ${asMechLimitText({ value: budget.value })}${LAYERS[budget.from]}`
      : 'no budget',
    ...(p95 === null ? [] : [`p95 ${asMechFigureText({ figure: p95 })}`]),
    max === null
      ? 'no figure of it'
      : `max ${asMechFigureText({ figure: max.seen })}${isRate ? ', at least' : ''}`,
    ...(max?.neverPast
      ? [`never past ${asMechFigureText({ figure: max.neverPast })}`]
      : []),
    ...(slowed !== null && toMilliseconds(slowed) > 0
      ? [`it slowed them for ${asMechFigureText({ figure: slowed })} in all`]
      : []),
    ...(callout === null ? [] : [asTextOfCallout({ callout })]),
  ].join(' · ');
};

const asTextOfCallout = (input: {
  callout: NonNullable<MechCostOfKey['callout']>;
}): string => {
  const { callout } = input;
  if (callout.kind === 'near-by-cache')
    return `${asMechFigureText({ figure: callout.cache })} of it file cache, which more ram would only fill again`;
  return callout.kind === 'near'
    ? `👉 near, at ${Math.round(callout.share * 100)}% of its budget`
    : `👉 far above, at ${Math.round(callout.times * 10) / 10}x the max`;
};

/** a limit is told as its author wrote it */
const asMechLimitText = (input: {
  value: NonNullable<MechCostOfKey['budget']>['value'];
}): string =>
  typeof input.value === 'string'
    ? input.value
    : asMechFigureText({ figure: input.value });

/**
 * .what = the processes it left alive, and what would keep them
 * .why = a repo finds its daemons before it writes a budget, not after (F208)
 */
const asNodesOfLeft = (
  input: { mech: MechCostOfMech },
  context: { gitroot: string },
): TreeNode[] => {
  const { mech } = input;
  if (mech.leftIn === 0 || mech.keeper) return [];
  const { left, leftIn, invocations, skill, trigg } = mech;
  const of = asMechOfAddress({ address: skill });
  const home = getOneRoleHomeRepo({
    ref: { repo: of?.repo ?? '.this' },
    gitroot: context.gitroot,
  });
  const ends = mech.keys.some((key) => key.budget)
    ? 'its budget has each ended, and the skill struck'
    : 'once a budget reaches it, each is ended, and the skill struck';
  return [
    {
      text: `👉 left a process alive in ${leftIn} of ${invocations} · ${left
        .flatMap(({ program, count }) => [`${program} (${count})`])
        .join(', ')}`,
      below: [
        ends,
        ...(home.kind === 'package'
          ? [`if it isn't meant to live on, mend it in ${home.from}`]
          : []),
        // a guard may keep none up by itself, and no record says which hook is one. to call a keeper is right for each
        ...(of?.kind === 'skill' && !trigg.startsWith('hook://')
          ? [
              {
                text: `to keep it, say so in ${asMechFileOfHome({ skill, home })}`,
                below: [
                  `skills: { ${of.skill}: { keeper: { reason: '<why it must live on>' } } }`,
                ],
              },
            ]
          : [
              'to keep it, call a keeper from it: a skill of its own, with `keeper` and a reason in its mech.yml',
            ]),
      ],
    },
  ];
};

const asNodeOfSums = (input: MechCost['sums'][number]): TreeNode => {
  const { owner, keys } = input;
  const wide = Math.max(...keys.flatMap(({ key }) => [key.length]));
  return {
    text: `${asMechSumOwnerText({ owner })}, ${owner.kind === 'repo' ? 'all at once' : 'all of its skills at once'}`,
    below: [
      ...keys.flatMap((one) => [
        {
          text: `${one.key.padEnd(wide)} = ${asTextOfSum(one)}`,

          // a limit on the disk is of some skills alone, so it says of which
          below:
            one.budget !== null && one.counts.what === 'dirs'
              ? one.counts.skills.flatMap((skill) => [`counts ${skill}`])
              : [],
        },
      ]),
      'counted in = what its invocations called, and what its keepers keep up',
    ],
  };
};

const asTextOfSum = (one: MechSumNear): string => {
  const { key, budget, max, sure } = one;
  const limit =
    budget === null
      ? 'no budget.sum'
      : `budget.sum ${asMechLimitText({ value: budget })}`;
  if (max === null)
    return `${limit} · not known, since ${
      MECH_BUDGET_KEYS[key].sums === 'dirs'
        ? 'no invocation here had a disk key, so no one counted what is written'
        : 'no invocation here ran where the kernel counts it'
    }`;
  return [
    limit,
    `max ${asMechFigureText({ figure: max.seen })}${sure === 'least' ? ', at least' : ''}`,
    ...(max.neverPast
      ? [`never past ${asMechFigureText({ figure: max.neverPast })}`]
      : []),
    ...(key === 'iron.ram.size' ? ['file cache counted in'] : []),
  ].join(' · ');
};
