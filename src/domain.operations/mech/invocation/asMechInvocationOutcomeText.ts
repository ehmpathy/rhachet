import { asDurationInWords, toMilliseconds } from 'iso-time';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechBudgetFrom } from '@src/domain.objects/mech/MechBudgetKey';
import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import type {
  MechBreachOfInvocation,
  MechBreachOfOrphan,
  MechInvocationReport,
} from '@src/domain.objects/mech/MechInvocationRecord';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import type { MechStrikeSettled } from '@src/domain.operations/mech/strike/setMechBudgetStrike';
import type { RoleHomeRepo } from '@src/domain.operations/role/getOneRoleHomeRepo';
import { asTreeNodeLines, type TreeNode } from '@src/utils/asTreeNodeLines';

import { asMechFigureText } from './asMechFigureText';
import { asMechFixLines } from './asMechFixLines';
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
 * .what = how an invocation ended, for whoever called it: what stopped it, against which limit, whose fault
 *   it was, and what to do; or null where there is naught to say
 * .why = a program that vanishes at exit 201 looks like a crash. so it says that a budget ended it, and says
 *   the cure, cost first
 *
 * .note = one that a quarantine turned away has a text of its own, `asMechQuarantineRefusedText`
 */
export const asMechInvocationOutcomeText = (input: {
  skill: string;
  trigg: string;
  tree: string;

  /** whom its strike lands on: the clone that its event was for, or null for all */
  clone: string | null;
  outcome: MechInvocationOutcome;
  report: MechInvocationReport | null;

  /** null where it broke naught of its own */
  breach: MechBreachTold | null;
  procs: MechProcLeft[];
  home: RoleHomeRepo;
}): string | null => {
  const told = input.breach
    ? asToldOfBreach({ ...input, breach: input.breach })
    : asToldOfOutcome(input);
  if (!told) return null;
  return [
    told.head,
    ...asTreeNodeLines({
      nodes: [
        `skill = ${input.skill}`,
        `trigg = ${input.trigg}`,
        ...told.nodes,
      ],
      indent: '   ',
    }),
    '',
  ].join('\n');
};

type Ask = Parameters<typeof asMechInvocationOutcomeText>[0];
type Told = { head: string; nodes: TreeNode[] };

const asToldOfBreach = (input: Ask & { breach: MechBreachTold }): Told => {
  const { skill, trigg, tree, home, report, procs } = input;
  const { breach, also, strike } = input.breach;
  const quarantine = strike.kind === 'counted' ? strike.quarantine : null;
  const now = quarantine?.by === 'this' ? ', and is now quarantined' : '';
  const lost =
    strike.kind === 'lost' ? ', but its strike could not be written' : '';
  const head = `${lost ? '💥 MalfunctionError' : '✋ ConstraintError'}: ${asHeadOfBreach(input)}${now}${lost}`;
  const about =
    breach.kind === 'orphan'
      ? ({
          kind: 'orphan',
          left: getAllListens({ procs }).length > 0 ? 'socket' : 'process',
        } as const)
      : ({ kind: 'key', key: breach.key, from: breach.limit.from } as const);
  return {
    head,
    nodes: [
      ...(breach.kind === 'orphan'
        ? asNodesOfOrphan({ procs })
        : Array.from([breach, ...also], (one) =>
            asLineOfKey({ breach: one, trigg, report }),
          )),
      ...asNodesOfKilled({ breach, procs, report }),
      ...asNodesOfStrike({ ...input, strike }),
      ...(breach.kind === 'orphan' ? [] : asNodesOfPace({ breach, report })),
      ...asMechFixLines({
        skill,
        trigg,
        home,
        about,
        reach: quarantine ? { skill, trigg, tree, clone: input.clone } : null,
      }),
    ],
  };
};

const asHeadOfBreach = (input: Ask & { breach: MechBreachTold }): string => {
  const { breach } = input.breach;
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
    entry: '',
    skill: '',
    'role.per.default':
      ", from its role's budget.per.default (it has no budget of its own)",
    'repo.per.default':
      ", from this repo's budget.per.default (it has no budget of its own)",
    'role.per.maximum': ", its role's maximum",
    'repo.per.maximum': ", this repo's maximum",
    'repo.trigg': `, this repo's cap on ${input.trigg}`,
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

const asNodesOfStrike = (
  input: Ask & { strike: MechBreachTold['strike'] },
): TreeNode[] => {
  const { strike, trigg } = input;
  if (strike.kind === 'spared')
    return ['strike = none (its events are tried again; the last try strikes)'];
  if (strike.kind === 'lifted')
    return ['strike = none (it is from before the last lift)'];
  if (strike.kind === 'lost')
    return [
      `dir = ${strike.dir}`,
      `cause = ${strike.cause}`,
      'to cure that: clear space on that disk, and the next strike lands as usual',
    ];
  const most = MECH_BUILTIN_LIMITS.strikes.strikes;
  const count =
    strike.count > most ? `${strike.count}` : `${strike.count} of ${most}`;
  const lead = `strike = ${count} in ${asDurationInWords(strike.window)}`;
  const { quarantine } = strike;
  if (!quarantine) return [lead];
  if (quarantine.by === 'earlier')
    return [`${lead} · it was quarantined before`];
  const each = trigg === 'call' ? 'call of it' : `run of it on ${trigg}`;
  return [
    `${lead} → quarantined by the roles mech quarantine`,
    `every ${each} from this worktree is now refused by rhx; a peer worktree is untouched`,
    ...(quarantine.marker.kind === 'unwritten'
      ? [
          `its marker waits in memory, at ${quarantine.marker.path}: the disk would not take it (${quarantine.marker.cause})`,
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
    ].join(' · ') + ` (${why})`,
  ];
};

/** one that broke naught of its own: it was in the way of others, others were in its way, or it was cut short */
const asToldOfOutcome = (input: Ask): Told | null => {
  const { skill, outcome, report } = input;
  const name = asMechName({ address: skill });
  const role = asMechOfAddress({ address: skill })?.role ?? 'its';
  const asConstraint = (what: string, nodes: TreeNode[]): Told => ({
    head: `✋ ConstraintError: ${what}`,
    nodes,
  });
  const retry = `fix: retry once fewer run, or read rhx roles mech statistics --by skill to see which fill it`;
  if (outcome.how === 'ended') return null;
  if (outcome.how === 'lost')
    return {
      head: `💥 MalfunctionError: ${name} is lost: its watch ended before it did`,
      nodes: ['strike = none', 'fix: run it again'],
    };
  if (outcome.how === 'timedout')
    return asConstraint(`${name} ran past the time this hook has`, [
      'strike = none (it broke no budget)',
      'fix: have it end sooner, or give it a time.wall of its own in mech.yml',
    ]);
  if (outcome.how === 'refused') {
    if (outcome.cause === 'quarantined')
      return asConstraint(`${name} is quarantined`, [
        'fix: see why with rhx roles mech quarantine get',
      ]);
    if (outcome.cause === 'keeper-in-fence')
      return asConstraint(
        `${name} keeps a process up, so it can't be called from inside a disk budget`,
        ['strike = none', 'fix: start it ahead of that, by a call of its own'],
      );
    const whose =
      outcome.cause === 'skill-full'
        ? name
        : outcome.cause === 'role-full'
          ? `the ${role} role`
          : 'this repo';
    return asConstraint(
      `${whose} has as many invocations live as its budget allows, so this one never started`,
      ['strike = none (it is not at fault)', retry],
    );
  }
  if (outcome.cause === 'interrupted')
    return asConstraint(`${name} was interrupted`, ['strike = none']);
  if (outcome.cause === 'box-kill')
    return asConstraint(
      `${name} stopped, since the box of what it keeps up broke its budget`,
      [
        'strike = none here (the box has its own)',
        'fix: see what is up, and how near its caps, with rhx roles skills keepers get',
      ],
    );
  if (outcome.cause === 'role-spent' || outcome.cause === 'repo-spent') {
    const sum =
      report?.around.sums?.[outcome.cause === 'role-spent' ? 'role' : 'repo'];
    const of =
      outcome.cause === 'role-spent' ? `the ${role} role` : 'this repo';
    const own = report?.used.iron.ram.size.max ?? null;
    const most = sum?.iron.ram.size.max ?? null;
    const figures: TreeNode[] = [
      ...(most === null
        ? []
        : [
            `budget = ${of}'s budget.sum of iron.ram.size · the most at once ${asMechFigureText({ figure: most })}`,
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
            'strike = none (it broke no budget of its own)',
            'fix: have less in memory at once, and give it an iron.ram.size of its own in mech.yml',
          ],
        )
      : asConstraint(
          `${of}'s live invocations passed their ram budget, so this invocation stopped`,
          [
            ...figures,
            `strike = none (${of}'s share of the box was full; this skill was not at fault)`,
            retry,
          ],
        );
  }

  // a key it broke with no limit of its own on file: told by its name alone
  return asConstraint(`${name} was cancelled at its budget`, [
    `key = ${outcome.cause}`,
    `fix: cut its cost; see rhx roles mech cost`,
  ]);
};
