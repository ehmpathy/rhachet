import type { MechWatchCost } from '@src/domain.objects/mech/MechWatchCost';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { asMechFigureText } from '@src/domain.operations/mech/invocation/asMechFigureText';
import { asIsoQuantOfCount } from '@src/infra/quant/asIsoQuantOfCount';
import { asIsoDurationOfMs } from '@src/infra/time/asIsoDurationOfMs';
import { asCountText } from '@src/utils/asCountText';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import type {
  MechStatisticsBy,
  MechStatisticsOf,
  MechTotals,
} from './genMechStatisticsTally';
import type { MechDirFill, MechSumFill } from './genMechSumsTally';
import { getAllMechRatesSlowed } from './getAllMechRatesSlowed';
import type { MechStatistics } from './getOneMechStatistics';

/** how many of a list a person is shown; json has each */
const MOST_SHOWN = 20;
const MOST_PARTS_SHOWN = 5;

/**
 * .what = who spent the most, as branches; then what the keepers kept up, who filled each sum, and the watch
 */
export const asMechStatisticsReadout = (input: {
  by: MechStatisticsBy;
  statistics: MechStatistics;
  keepers: string[];
}): TreeNode[] => {
  const { by, statistics, keepers } = input;
  const { ranked, keptUp, fills, dirs, watch } = statistics;
  return [
    {
      text: `by ${by}, the most cpu first`,
      below: asShown({
        nodes: ranked.flatMap((one) => [asNodeOfRanked({ by, one, keepers })]),
        most: MOST_SHOWN,
      }),
    },
    ...(keptUp.length > 0
      ? [
          {
            text: 'kept up by keepers, in none of the above',
            below: keptUp.flatMap(({ skill, cpuMs }) => [
              `${skill} · cpu ${asSpan(cpuMs)}`,
            ]),
          },
        ]
      : []),
    ...(by === 'skill'
      ? [...asNodesOfFills({ fills }), ...asNodesOfDirs({ dirs })]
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

const asNodeOfRanked = (input: {
  by: MechStatisticsBy;
  one: MechStatisticsOf;
  keepers: string[];
}): TreeNode => {
  const { by, one, keepers } = input;
  const whose =
    by === 'clone'
      ? one.whose === null
        ? 'no clone, so a person or a trigg'
        : asCloneAddressHuman({ slug: null, serial: one.whose })
      : (one.whose ?? '');
  const asPart = (part: MechStatisticsOf['parts'][number]): string =>
    by === 'skill'
      ? part.trigg
      : by === 'trigg'
        ? part.skill
        : `${part.skill} · ${part.trigg}`;
  return {
    text: [
      whose,
      ...(by === 'skill' && keepers.includes(whose) ? ['keeper'] : []),
      ...asTotalsTexts({ totals: one.totals }),
    ].join(' · '),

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

const asSpan = (ms: number): string =>
  asMechFigureText({ figure: asIsoDurationOfMs({ ms }) });

const asTotalsTexts = (input: { totals: MechTotals }): string[] => {
  const { totals } = input;
  const slowed = getAllMechRatesSlowed({
    by: {
      ...(totals.slowedMs['iron.cpu.rate'] && {
        'iron.cpu.rate': asIsoDurationOfMs({
          ms: totals.slowedMs['iron.cpu.rate'],
        }),
      }),
      ...(totals.slowedMs['iron.disk.rate'] && {
        'iron.disk.rate': asIsoDurationOfMs({
          ms: totals.slowedMs['iron.disk.rate'],
        }),
      }),
    },
  });
  return [
    `cpu ${asSpan(totals.cpuMs)}`,
    `wall ${asSpan(totals.wallMs)}`,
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

const asNodesOfFills = (input: { fills: MechSumFill[] }): TreeNode[] => {
  const { fills } = input;
  const whose = [...new Set(fills.flatMap(({ of }) => [of]))].sort();
  return whose.flatMap((of) => [
    {
      text:
        of === '*'
          ? 'in the sum of this repo, the most ram first'
          : `in the sum of role ${of}, the most ram first`,
      below: asShown({
        nodes: fills
          .filter((one) => one.of === of)
          .flatMap((one) => [
            `${one.skill} · ram ${asMechFigureText({ figure: asIsoQuantOfCount({ count: one.ram, family: 'B' }) })} at most · ${asCountText({ count: one.count, of: 'invocation' })}`,
          ]),
        most: MOST_PARTS_SHOWN,
      }),
    },
  ]);
};

/** what is on the disk, by the last word of each skill that has a disk key: the others are in no disk sum */
const asNodesOfDirs = (input: { dirs: MechDirFill[] }): TreeNode[] => {
  const { dirs } = input;
  const whose = [...new Set(dirs.flatMap(({ of }) => [of]))].sort();
  return whose.flatMap((of) => [
    {
      text: `on the disk of ${of === '*' ? 'this repo' : `role ${of}`}, the most first`,
      below: asShown({
        nodes: dirs
          .filter((one) => one.of === of)
          .flatMap((one) => [
            `${one.skill} · ${asMechFigureText({ figure: asIsoQuantOfCount({ count: one.bytes, family: 'B' }) })} in its own dir, as its last invocation ended`,
          ]),
        most: MOST_PARTS_SHOWN,
      }),
    },
  ]);
};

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
