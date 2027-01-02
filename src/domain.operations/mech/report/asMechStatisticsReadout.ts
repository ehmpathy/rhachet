import type { IsoTimeStamp } from 'iso-time';

import type { MechScope } from '@src/domain.objects/mech/MechScope';
import type { MechWatchCost } from '@src/domain.objects/mech/MechWatchCost';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { asMechAliveText } from '@src/domain.operations/mech/text/asMechAliveText';
import { asMechFigureText } from '@src/domain.operations/mech/text/asMechFigureText';
import { asIsoQuantOfCount } from '@src/infra/quant/asIsoQuantOfCount';
import { asCountText } from '@src/utils/asCountText';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asMechSumOwnerText } from './asMechSumOwnerText';
import type {
  MechStatisticsBy,
  MechStatisticsOf,
  MechStatisticsWhose,
  MechTotals,
} from './genMechStatisticsTally';
import type { MechSumFilled } from './genMechSumsTally';
import { getAllMechRatesSlowed } from './getAllMechRatesSlowed';
import type { MechStatistics } from './getOneMechStatistics';

/** how many of a list a person is shown; json has each */
const MOST_SHOWN = 20;
const MOST_PARTS_SHOWN = 5;

/**
 * .what = who is alive now, as branches; then who spent the most, what the keepers kept up, who filled each sum, and
 *   the watch
 */
export const asMechStatisticsReadout = (input: {
  by: MechStatisticsBy;
  statistics: MechStatistics;
  scope: MechScope['kind'];
  now: IsoTimeStamp;
}): TreeNode[] => {
  const { by, statistics, scope, now } = input;
  const { alive, ranked, keptUp, filled, watch } = statistics;
  return [
    ...(alive.length > 0
      ? [
          {
            text: 'alive now, and on no record yet, the oldest first',
            below: asShown({
              nodes: alive.flatMap((one) => [
                `${asMechAliveText({ one, now })}${scope === 'grove' ? ` · in ${one.tree}` : ''}`,
              ]),
              most: MOST_SHOWN,
            }),
          },
        ]
      : []),
    ...(ranked.length > 0
      ? [
          {
            text: `by ${by}, the most cpu first`,
            below: asShown({
              nodes: ranked.flatMap((one) => [asNodeOfRanked({ one })]),
              most: MOST_SHOWN,
            }),
          },
        ]
      : []),
    ...(keptUp.length > 0
      ? [
          {
            text: 'kept up by keepers, in none of the above',
            below: keptUp.flatMap(({ skill, time }) => [
              `${skill} · cpu ${asMechFigureText({ figure: time.cpu })}`,
            ]),
          },
        ]
      : []),
    ...(by === 'skill'
      ? [
          ...filled.flatMap((one) => asNodesOfRan({ one })),
          ...filled.flatMap((one) => asNodesOfDirs({ one })),
        ]
      : []),
    asNodeOfWatch({ watch }),
  ];
};

/** the first few, and how many more there are */
const asShown = (input: { nodes: TreeNode[]; most: number }): TreeNode[] => {
  const over = input.nodes.length - input.most;
  return over > 0
    ? [
        ...input.nodes.slice(0, input.most),
        `and ${over} more, by --output json`,
      ]
    : input.nodes;
};

const asWhoseText = ({ whose }: { whose: MechStatisticsWhose }): string => {
  if (whose.by === 'skill')
    return whose.keeper ? `${whose.skill} · keeper` : whose.skill;
  if (whose.by === 'trigg') return whose.trigg;
  if (whose.by === 'clone')
    return whose.clone === null
      ? 'no clone, so a person or a trigg'
      : asCloneAddressHuman({ slug: null, serial: whose.clone });
  return whose.role === null
    ? 'no role'
    : `${whose.role.repo}/${whose.role.role}`;
};

const asNodeOfRanked = (input: { one: MechStatisticsOf }): TreeNode => {
  const { one } = input;
  const { by } = one.whose;
  const asPart = (part: MechStatisticsOf['parts'][number]): string =>
    by === 'skill'
      ? part.trigg
      : by === 'trigg'
        ? part.skill
        : `${part.skill} · ${part.trigg}`;
  return {
    text: [asWhoseText(one), ...asTotalsTexts({ totals: one.totals })].join(
      ' · ',
    ),

    // one part is the whole of it, told by its name alone
    below:
      one.parts.length === 1
        ? one.parts.flatMap((part) => [asPart(part)])
        : asShown({
            nodes: one.parts.flatMap((part) => [
              [asPart(part), ...asTotalsTexts(part)].join(' · '),
            ]),
            most: MOST_PARTS_SHOWN,
          }),
  };
};

const asTotalsTexts = (input: { totals: MechTotals }): string[] => {
  const { totals } = input;
  const slowed = getAllMechRatesSlowed({ by: totals.slowed.byBudget });
  return [
    `cpu ${asMechFigureText({ figure: totals.time.cpu })}`,
    `wall ${asMechFigureText({ figure: totals.time.wall })}`,
    asCountText({ count: totals.invocations, of: 'invocation' }),
    ...(totals.depthMost > 0 ? [`depth TASK ${totals.depthMost}`] : []),
    ...(totals.strikes > 0
      ? [asCountText({ count: totals.strikes, of: 'strike' })]
      : []),
    ...(totals.refused > 0 ? [`${totals.refused} refused`] : []),
    ...(totals.unmeasured > 0 ? [`${totals.unmeasured} with no figure`] : []),
    ...slowed.flatMap(([key, span]) => [
      `slowed ${asMechFigureText({ figure: span })} by ${key}`,
    ]),
  ];
};

const asNodesOfRan = (input: { one: MechSumFilled }): TreeNode[] => {
  const { owner, ran, keptUp } = input.one;
  if (ran.length + keptUp.length === 0) return [];
  return [
    {
      text: `in the sum of ${asMechSumOwnerText({ owner })}, the most ram first`,
      below: [
        ...asShown({
          nodes: ran.flatMap(({ skill, ram, count }) => [
            `${skill} · ram ${asBytesText(ram)} at most · ${asCountText({ count, of: 'invocation' })}`,
          ]),
          most: MOST_PARTS_SHOWN,
        }),
        ...keptUp.flatMap(({ skill, ram }) => [
          `${skill} · keeper, up now · ram ${asBytesText(ram)} in its box`,
        ]),
      ],
    },
  ];
};

/** what is on the disk, by the last word of each skill that has a disk key: the others are in no disk sum */
const asNodesOfDirs = (input: { one: MechSumFilled }): TreeNode[] => {
  const { owner, dirs } = input.one;
  if (dirs.length === 0) return [];
  return [
    {
      text: `on the disk of ${asMechSumOwnerText({ owner })}, the most first`,
      below: asShown({
        nodes: dirs.flatMap(({ skill, bytes }) => [
          `${skill} · ${asBytesText(bytes)} in its own dir, as its last invocation ended`,
        ]),
        most: MOST_PARTS_SHOWN,
      }),
    },
  ];
};

const asBytesText = (bytes: number): string =>
  asMechFigureText({
    figure: asIsoQuantOfCount({ count: bytes, family: 'B' }),
  });

/**
 * .what = what the watch itself spent, beside what it ended and refused
 * .why = whether it pays for itself is read, never taken on trust (F339)
 */
const asNodeOfWatch = (input: { watch: MechWatchCost }): TreeNode => {
  const { spent, boxShare, shares, ended, refused, payback } = input.watch;
  if (spent === null)
    return {
      text: 'the watch itself',
      below: ['no figure of its cost is on record in that span'],
    };
  const asShare = (one: { count: number }): string =>
    asCountText({ count: one.count, of: 'record' });
  return {
    text: `the watch itself · cpu ${asMechFigureText({ figure: spent.time.cpu })} · ${asPercent(boxShare)} of this box's cpu · ram ${asMechFigureText({ figure: spent.iron.ram.size.max })} at most`,
    below: [
      `invocations that ended well = ${asMechFigureText({ figure: shares.clean.time.cpu })} · ${asShare(shares.clean)}`,
      `strikes, cuts, and hooks with no gate = ${asMechFigureText({ figure: shares.settled.time.cpu })} · ${asShare(shares.settled)}`,
      ...Object.entries(shares.upkeep).flatMap(([task, one]) =>
        one
          ? [
              `its own ${task} = ${asMechFigureText({ figure: one.time.cpu })} · ${asShare(one)}`,
            ]
          : [],
      ),
      ...(ended
        ? [
            `it ended ${asCountText({ count: ended.count, of: 'invocation' })}, which had ${asMechFigureText({ figure: ended.iron.cpu.rate })}, ram ${asMechFigureText({ figure: ended.iron.ram.size })}, and depth ${asMechFigureText({ figure: ended.proc.depth })} in use`,
          ]
        : ['it ended none here, so this is what it costs to stand ready']),
      ...(refused > 0
        ? [
            `it refused ${asCountText({ count: refused, of: 'call' })}, by quarantine`,
          ]
        : []),
      ...(payback
        ? [
            `had those gone on as they were, they would have burned that cpu again in ${asMechFigureText({ figure: payback })}`,
          ]
        : []),
    ],
  };
};

const asPercent = (share: number): string => {
  const percent = share * 100;
  return percent > 0 && percent < 0.01
    ? 'under 0.01%'
    : `${Math.round(percent * 100) / 100}%`;
};
