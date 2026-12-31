import type { IsoDuration } from 'iso-time';

import {
  MECH_BUDGET_KEYS,
  type MechBudgetValues,
  type MechSumKey,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asMechBudgetAmount } from '@src/domain.operations/mech/budget/asMechBudgetAmount';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';
import { genLookupMade } from '@src/utils/genLookupMade';

import { asMechFigureOfAmount } from './asMechFigureOfAmount';
import { asMechNodeMax, type MechNodeLook } from './asMechNodeMax';
import { MECH_KEY_FIGURES } from './MECH_KEY_FIGURES';

type Figure = IsoDuration | IsoQuant;

/**
 * .what = how near a role, or the repo, came to its `budget.sum` of one key
 */
export interface MechSumNear {
  /** `<repo>/<role>`, or `*` for the repo's */
  of: string;
  key: MechSumKey;

  /** null where no sum of it is set */
  budget: Figure | null;

  /** null where no invocation had a figure of it */
  max: { seen: Figure; neverPast: Figure | null } | null;

  /** `least` where a mean may hide a busy moment */
  sure: 'exact' | 'least';

  /** all that ran in its node, or what is in the dirs of the skills that have a disk key (F321) */
  counts: { what: 'node' } | { what: 'dirs'; skills: string[] };
}

/**
 * .what = who had an invocation in a sum, how many, and the most ram that any one had
 */
export interface MechSumFill {
  of: string;
  skill: string;
  count: number;
  ram: number;
}

/**
 * .what = what the own dirs of one skill had in them, of those that a disk sum totals
 *
 * .note = as its last invocation left them: bytes stay on a disk once their invocation is over (F393)
 */
export interface MechDirFill {
  of: string;
  skill: string;
  bytes: number;
}

/** the keys a sum may have, in the order they are told, and how sure a figure of one is */
const SUM_KEYS: Record<MechSumKey, MechSumNear['sure']> = {
  'iron.cpu.rate': 'least',
  'iron.ram.size': 'exact',
  'iron.disk.size': 'exact',
  'iron.disk.rate': 'least',
  'proc.width': 'exact',
};
const SUM_KEYS_LISTED: MechSumKey[] = Object.keys(SUM_KEYS).filter(
  (key): key is MechSumKey => key in SUM_KEYS,
);

/**
 * .what = the records of a span, one at a time → how near each sum came, and who was in it
 * .why = it is the kernel's own count of the sum's node, so a skill that an invocation called and a server
 *   that a keeper keeps up are in it. no total of our records would have them (F310)
 *
 * .note = a node's figure is its worktree's own, by `sums.tree8`, whoever's record has it; a dir's is its
 *   own skill's role's, in the worktree of the record (F314)
 */
export const genMechSumsTally = (input: {
  /** one worktree's; null for every one */
  tree: { tree: string; tree8: string } | null;
}): {
  add: (record: MechLedgerRecord) => void;
  get: (of: {
    sums: { of: string; values: MechBudgetValues }[];

    /** each skill here with a disk key of its own, whichever role's */
    skillsWithDisk: string[];
  }) => MechSumNear[];
  fills: () => MechSumFill[];
  dirs: () => MechDirFill[];
} => {
  const { tree } = input;
  const nodes = genLookupMade<{ looks: MechNodeLook[] }>({
    make: () => ({ looks: [] }),
  });
  const fills = genLookupMade<MechSumFill>({
    make: (name) => {
      const [of = '', skill = ''] = name.split(' ');
      return { of, skill, count: 0, ram: 0 };
    },
  });
  const dirs = genLookupMade({
    make: (name) => {
      const [of = '', skill = ''] = name.split(' ');
      return { of, skill, bytes: 0, seenAt: '' };
    },
  });
  const setLook = (of: string, key: MechSumKey, look: MechNodeLook): void => {
    const kept = nodes.get(`${of} ${key}`);
    kept.looks = asLooksKept({ all: kept.looks, look });
  };

  // the sums of a node: cpu, ram, and width
  const setNodeAdded = (
    record: MechInvocationRecord,
    whose: 'role' | 'repo',
  ): void => {
    const { around, used } = record.report ?? {};
    const sums = around?.sums;
    if (!around || !sums || (tree && sums.tree8 !== tree.tree8)) return;
    const sum = sums[whose];
    const of = whose === 'repo' ? '*' : asSlashed({ dotted: sum.of });
    const { max } = sum.iron.ram.size;
    for (const key of [
      'iron.cpu.rate',
      'iron.ram.size',
      'proc.width',
    ] as const) {
      const figure = MECH_KEY_FIGURES[key].ofSum(around, whose);
      const top = key === 'iron.ram.size' ? max : null;
      if (figure === null && top === null) continue;
      setLook(of, key, {
        node: `${sums.tree8} ${sum.node ?? '-'}`,
        now: figure === null ? null : asMechBudgetAmount({ value: figure }),
        max: top === null ? null : asMechBudgetAmount({ value: top }),
      });
    }
    const fill = fills.get(`${of} ${record.invoked.skill}`);
    const own = used?.iron.ram.size.max ?? null;
    fill.count++;
    fill.ram = Math.max(
      fill.ram,
      own === null ? 0 : asMechBudgetAmount({ value: own }),
    );
  };

  // the sums of dirs: what is on the disk, and how fast it came
  const setDirsAdded = (
    record: MechInvocationRecord,
    whose: 'role' | 'repo',
  ): void => {
    const around = record.report?.around;
    const mech = asMechOfAddress({ address: record.invoked.skill });
    const isHere =
      !tree || record.tree === tree.tree || record.tree === tree.tree8;
    if (!around?.disk || !mech || !isHere) return;
    const of = whose === 'repo' ? '*' : `${mech.repo}/${mech.role}`;
    for (const key of ['iron.disk.size', 'iron.disk.rate'] as const) {
      const figure = MECH_KEY_FIGURES[key].ofSum(around, whose);
      if (figure === null) continue;
      setLook(of, key, {
        node: record.tree,
        now: asMechBudgetAmount({ value: figure }),
        max: null,
      });
    }

    // its own dir, in each worktree by itself
    const own = record.report?.used.iron.disk?.size ?? null;
    const dir = dirs.get(`${of} ${record.invoked.skill} ${record.tree}`);
    if (own === null || record.occurredAt < dir.seenAt) return;
    dir.bytes = asMechBudgetAmount({ value: own });
    dir.seenAt = record.occurredAt;
  };
  return {
    add: (record) => {
      if (record.kind !== 'invocation') return;
      for (const whose of ['role', 'repo'] as const) {
        setNodeAdded(record, whose);
        setDirsAdded(record, whose);
      }
    },
    get: ({ sums, skillsWithDisk }) =>
      sums.flatMap(({ of, values }) =>
        SUM_KEYS_LISTED.flatMap((key): MechSumNear[] => {
          const most = asMechNodeMax({
            looks: nodes.get(`${of} ${key}`).looks,
          });
          return [
            {
              of,
              key,
              budget: values[key] ?? null,
              max: most && {
                seen: asMechFigureOfAmount({ key, amount: most.seen }),
                neverPast:
                  most.neverPast === null
                    ? null
                    : asMechFigureOfAmount({ key, amount: most.neverPast }),
              },
              sure: SUM_KEYS[key],
              counts:
                MECH_BUDGET_KEYS[key].sums === 'dirs'
                  ? {
                      what: 'dirs',
                      skills: skillsWithDisk.filter(
                        (skill) => of === '*' || asRoleOfSkill(skill) === of,
                      ),
                    }
                  : { what: 'node' },
            },
          ];
        }),
      ),
    fills: () => fills.all().sort((a, b) => b.ram - a.ram || b.count - a.count),
    dirs: () => {
      const summed = genLookupMade<MechDirFill>({
        make: (name) => {
          const [of = '', skill = ''] = name.split(' ');
          return { of, skill, bytes: 0 };
        },
      });
      for (const { of, skill, bytes, seenAt } of dirs.all())
        if (seenAt) summed.get(`${of} ${skill}`).bytes += bytes;
      return summed.all().sort((a, b) => b.bytes - a.bytes);
    },
  };
};

const asRoleOfSkill = (address: string): string | null => {
  const mech = asMechOfAddress({ address });
  return mech && `${mech.repo}/${mech.role}`;
};

/** `<repo>.<role>` as a node is named → `<repo>/<role>`; a role has no dot in its name */
const asSlashed = (input: { dotted: string }): string => {
  const at = input.dotted.lastIndexOf('.');
  return `${input.dotted.slice(0, at)}/${input.dotted.slice(at + 1)}`;
};

/**
 * .what = the looks at a node that asMechNodeMax can tell apart: the most in use, its least max, its most
 * .why = ten thousand looks at one node take two places
 */
const asLooksKept = (input: {
  all: MechNodeLook[];
  look: MechNodeLook;
}): MechNodeLook[] => {
  const { node } = input.look;
  const others = input.all.filter((one) => one.node !== node);
  const own = [...input.all.filter((one) => one.node === node), input.look];
  const maxes = own.flatMap(({ max }) => (max === null ? [] : [max]));
  const nows = own.flatMap(({ now }) => (now === null ? [] : [now]));
  const now = nows.length > 0 ? Math.max(...nows) : null;
  if (maxes.length === 0) return [...others, { node, now, max: null }];
  return [
    ...others,
    { node, now, max: Math.min(...maxes) },
    { node, now, max: Math.max(...maxes) },
  ];
};
