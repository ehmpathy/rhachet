import { toMilliseconds } from 'iso-time';

import type { MechBudgetFrom } from '@src/domain.objects/mech/MechBudgetKey';
import type {
  MechBreachOfInvocation,
  MechBreachOfOrphan,
  MechInvocationReport,
} from '@src/domain.objects/mech/MechInvocationRecord';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechQuarantineRefuser } from '@src/domain.operations/mech/quarantine/asMechQuarantineRefuser';
import { asMechStrikeCountText } from '@src/domain.operations/mech/strike/asMechStrikeCountText';
import type { MechStrikeSettled } from '@src/domain.operations/mech/strike/setMechBudgetStrike';
import { asMechCallLines } from '@src/domain.operations/mech/text/asMechCallLines';
import { asMechDiskCureText } from '@src/domain.operations/mech/text/asMechDiskCureText';
import { asMechFigureText } from '@src/domain.operations/mech/text/asMechFigureText';
import { asMechFixLines } from '@src/domain.operations/mech/text/asMechFixLines';
import { asMechToldText } from '@src/domain.operations/mech/text/asMechToldText';
import type { RoleHomeRepo } from '@src/domain.operations/role/getOneRoleHomeRepo';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import type { MechProcLeft } from './asMechInvocationOfFile';

/**
 * .what = what an invocation did wrong, and what came of it
 *
 * .note = `spared`: it was for events that will be tried again, so it strikes no one. `lost`: the strike was
 *   owed, and the disk would not take it
 */
export type MechBreachTold = {
  breach: MechBreachOfInvocation | MechBreachOfOrphan;
  also: MechBreachOfInvocation[];
  strike:
    | MechStrikeSettled
    | { kind: 'spared' }
    | { kind: 'lost'; dir: string; cause: string };
};

/**
 * .what = what an invocation did wrong, for whoever called it: the limit it broke, or what it left; its
 *   strike; and what to do
 * .why = a program that vanishes at exit 201 looks like a crash. so it says that a budget ended it, and says
 *   the cure, cost first
 *
 * .note = one that broke naught of its own is told by `asMechOutcomeText`
 */
export const asMechBreachText = (input: {
  skill: string;
  trigg: string;

  /** what its trigg runs, for a hook that its address names by a hash; null where no one knows it */
  call: string | null;
  home: RoleHomeRepo;
  told: MechBreachTold;

  /** where its strike lands: the worktree, and the one clone its event was for, or null for all */
  reach: { tree: string; clone: string | null };

  /** null where it never began */
  report: MechInvocationReport | null;
  procs: MechProcLeft[];

  /** who has the room that it did not find, as branches */
  inTheWay: TreeNode[];
}): string => {
  const { skill, trigg, home, reach, report, procs, inTheWay } = input;
  const { breach, also, strike } = input.told;
  const quarantine = strike.kind === 'counted' ? strike.quarantine : null;
  const now = quarantine?.by === 'this' ? ', and is now quarantined' : '';
  const lost =
    strike.kind === 'lost' ? ', but its strike could not be written' : '';
  const head = `${lost ? '💥 MalfunctionError' : '✋ ConstraintError'}: ${asHeadOfBreach({ skill, breach, procs })}${now}${lost}`;
  const about =
    breach.kind === 'orphan'
      ? ({
          kind: 'orphan',
          left: getAllListens({ procs }).length > 0 ? 'socket' : 'process',
        } as const)
      : ({ kind: 'key', key: breach.key, from: breach.limit.from } as const);
  return asMechToldText({
    head,
    skill,
    trigg,
    nodes: [
      ...asMechCallLines(input),
      ...(breach.kind === 'orphan'
        ? asNodesOfOrphan({ procs })
        : Array.from([breach, ...also], (one) =>
            asLineOfKey({ breach: one, trigg, report }),
          )),
      ...inTheWay,
      ...asNodesOfKilled({ breach, procs, report }),
      ...asNodesOfStrike({ strike, trigg }),
      ...(breach.kind === 'orphan' ? [] : asNodesOfPace({ breach, report })),
      ...asMechFixLines({
        skill,
        trigg,
        home,
        about,
        reach: quarantine ? { skill, trigg, ...reach } : null,
      }),
    ],
  });
};

const asHeadOfBreach = (input: {
  skill: string;
  breach: MechBreachTold['breach'];
  procs: MechProcLeft[];
}): string => {
  const { breach } = input;
  const name = asMechName({ address: input.skill });
  if (breach.kind === 'orphan')
    return getAllListens(input).length > 0
      ? `${name} left a listen socket open after it ended`
      : `${name} left a process alive after it ended`;
  if (breach.key !== 'proc.width') return `${name} was cancelled at its budget`;
  const [atWork, most] = [breach.used, breach.limit.value].flatMap((quant) => [
    Number(quant.split(' ')[1]),
  ]);
  return atWork !== undefined && most !== undefined && atWork > most
    ? `${name} has ${atWork} invocations live, more than its budget allows`
    : `${name} has ${atWork} ${atWork === 1 ? 'invocation' : 'invocations'} live, as many as its budget allows`;
};

/** a layer is named where it isn't the skill's own, since no one would look for it there */
const asLayerText = (input: { from: MechBudgetFrom; trigg: string }): string =>
  ({
    trigg: '',
    skill: '',
    'role.per.default':
      ", from its role's budget.per.default, since it has no budget of its own",
    'repo.per.default':
      ", from this repo's budget.per.default, since it has no budget of its own",
    'role.per.maximum': ", from its role's maximum",
    'repo.per.maximum': ", from this repo's maximum",
    'repo.trigg': `, from this repo's limit on ${input.trigg}`,
  })[input.from];

const asLineOfKey = (input: {
  breach: MechBreachOfInvocation;
  trigg: string;
  report: MechInvocationReport | null;
}): string => {
  const { breach, trigg, report } = input;
  const { key, limit } = breach;
  const lead = `key = ${key} ${limit.value}${asLayerText({ from: limit.from, trigg })}`;
  const used = asMechFigureText({ figure: breach.used });
  if (key === 'proc.width') return `${lead} · at work ${used}`;
  const wall = report?.used.time.wall ?? null;
  return key === 'time.wall' || wall === null
    ? `${lead} · measured ${used}`
    : `${lead} · measured ${used} at ${asMechFigureText({ figure: wall })} of wall`;
};

const getAllListens = (input: { procs: MechProcLeft[] }): string[] =>
  input.procs.flatMap((proc) => proc.listens);

const asNodesOfOrphan = (input: { procs: MechProcLeft[] }): TreeNode[] => [
  ...input.procs.flatMap((proc) => [
    `orphan = pid ${proc.pid} · ${proc.command}`,
  ]),
  ...getAllListens(input).flatMap((one) => [`socket = ${one} (listen)`]),
];

const asNodesOfKilled = (input: {
  breach: MechBreachTold['breach'];
  procs: MechProcLeft[];
  report: MechInvocationReport | null;
}): TreeNode[] => {
  const { breach, procs, report } = input;
  if (breach.kind === 'orphan')
    return [
      `killed = ${procs.length} ${procs.length === 1 ? 'process' : 'processes'}`,
    ];

  // the kernel counts each thread too, so it is no count of processes
  const freed = report?.cleanup.freed?.proc.depth ?? null;
  return freed === null
    ? []
    : [`killed = ${freed.split(' ')[1]} at once, processes and threads`];
};

const asNodesOfStrike = (input: {
  strike: MechBreachTold['strike'];
  trigg: string;
}): TreeNode[] => {
  const { strike, trigg } = input;
  if (strike.kind === 'spared')
    return [
      'strike = none, since its events are tried again; the last try strikes',
    ];
  if (strike.kind === 'lifted')
    return ['strike = none, since it is from before the last lift'];
  if (strike.kind === 'lost')
    return [
      `dir = ${strike.dir}`,
      {
        text: `cause = ${strike.cause}`,
        below: [
          `solve = ${asMechDiskCureText({ cause: strike.cause })}, and the next strike lands as usual`,
        ],
      },
    ];
  const lead = asMechStrikeCountText(strike);
  const { quarantine } = strike;
  if (!quarantine) return [lead];
  if (quarantine.by === 'earlier')
    return [`${lead} · it was quarantined before`];
  const each = trigg === 'call' ? 'call of it' : `invocation of it on ${trigg}`;
  return [
    `${lead} → quarantined by the roles mech quarantine`,
    `every ${each} from this worktree is now refused by ${asMechQuarantineRefuser({ trigg })}; a peer worktree is untouched`,
    ...(quarantine.marker.kind === 'unwritten'
      ? [
          `its marker waits in memory, at ${quarantine.marker.path}, since the disk would not take it: ${quarantine.marker.cause}`,
        ]
      : []),
  ];
};

/** did it work, or did it wait? the two have two cures */
const asNodesOfPace = (input: {
  breach: MechBreachOfInvocation;
  report: MechInvocationReport | null;
}): TreeNode[] => {
  const { breach, report } = input;
  if (!report || !breach.key.startsWith('time.')) return [];
  const [wall, cpu] = [report.used.time.wall, report.used.time.cpu];
  if (wall === null || cpu === null || toMilliseconds(wall) === 0) return [];
  const share = toMilliseconds(cpu) / toMilliseconds(wall);
  const { byBox, byBudget } = report.slowed;
  const queued = byBox === null ? null : toMilliseconds(byBox);
  const why =
    queued !== null && queued >= toMilliseconds(wall) / 2
      ? 'the box was busy: it waited for a cpu'
      : share >= 0.5
        ? 'the invocation worked; it did not wait'
        : 'it waited, and not for a cpu';
  return [
    [
      `cpu share = ${share.toFixed(2)}`,
      ...(byBox === null
        ? []
        : [`queued ${asMechFigureText({ figure: byBox })}`]),
      ...Object.entries(byBudget).flatMap(([key, span]) =>
        toMilliseconds(span) > 0
          ? [`slowed ${asMechFigureText({ figure: span })} by its own ${key}`]
          : [],
      ),
      why,
    ].join(' · '),
  ];
};
