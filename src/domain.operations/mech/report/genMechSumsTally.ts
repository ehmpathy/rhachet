import {
  type IsoDuration,
  type IsoTimeStamp,
  toMillisecondsSinceEpoch,
} from 'iso-time';

import { isMechRecordInScope } from '@src/access/daos/daoMechLedger/isMechRecordInScope';
import {
  MECH_BUDGET_KEYS,
  type MechBudgetValues,
  type MechSumKey,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import type { MechScope } from '@src/domain.objects/mech/MechScope';
import type { MechSumOwner } from '@src/domain.objects/mech/MechSumOwner';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asMechBudgetAmount } from '@src/domain.operations/mech/budget/asMechBudgetAmount';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';
import { genLookupMade } from '@src/utils/genLookupMade';

import { asMechFigureOfAmount } from './asMechFigureOfAmount';
import { asMechNodeMax, type MechNodeLook } from './asMechNodeMax';
import type { MechBoxLookOf } from './getAllMechBoxLooks';
import type { MechSumLookOf } from './getAllMechSumLooks';
import { MECH_KEY_FIGURES } from './MECH_KEY_FIGURES';

type Figure = IsoDuration | IsoQuant;

/**
 * .what = how near a role, or the repo, came to its `budget.sum` of one key
 */
export interface MechSumNear {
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
 * .what = what filled the sums of one owner, the most first
 */
export interface MechSumFilled {
  owner: MechSumOwner;

  /** who had an invocation in its node, how many, and the most ram that any one had */
  ran: { skill: string; count: number; ram: number }[];

  /** each keeper that is up, and the ram that its box has now */
  keptUp: { skill: string; ram: number }[];

  /**
   * .what = what the own dirs of each skill have in them, of those that a disk sum totals
   *
   * .note = as its last invocation left them: bytes stay on a disk once their invocation is over (F393)
   */
  dirs: { skill: string; bytes: number }[];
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
  scope: MechScope;
}): {
  add: (record: MechLedgerRecord) => void;

  /** the node of a sum as it is now, and a keeper's box in one */
  addSumNow: (one: MechSumLookOf) => void;
  addBoxNow: (one: Pick<MechBoxLookOf, 'skill' | 'look'>) => void;

  /** how near one owner's sums came, a line per key */
  near: (of: {
    owner: MechSumOwner;
    values: MechBudgetValues;

    /** each skill here with a disk key of its own, whichever role's */
    skillsWithDisk: string[];
  }) => MechSumNear[];

  /** the repo's first, then each role's, by name */
  filled: () => MechSumFilled[];
} => {
  const { scope } = input;
  const owners = genLookupMade({
    make: (owner: MechSumOwner) => ({
      owner,
      sums: genLookupMade({
        make: (_key: MechSumKey): { looks: MechNodeLook[] } => ({ looks: [] }),
      }),
      ran: genLookupMade({
        make: (skill: string) => ({ skill, count: 0, ram: 0 }),
      }),
      keptUp: genLookupMade({ make: (skill: string) => ({ skill, ram: 0 }) }),
      dirs: genLookupMade({
        make: (skill: string) => ({
          skill,
          trees: genLookupMade({
            make: (
              _tree: string,
            ): { bytes: number; seen: IsoTimeStamp | null } => ({
              bytes: 0,
              seen: null,
            }),
          }),
        }),
      }),
    }),
  });
  const setLook = (
    owner: MechSumOwner,
    key: MechSumKey,
    look: MechNodeLook,
  ): void => {
    const kept = owners.get(owner).sums.get(key);
    kept.looks = asLooksKept({ all: kept.looks, look });
  };

  // the sums of a node: cpu, ram, and width
  const setNodeAdded = (
    record: MechInvocationRecord,
    whose: MechSumOwner['kind'],
  ): void => {
    const { around, used } = record.report ?? {};
    const sums = around?.sums;
    if (!around || !sums) return;
    if (scope.kind === 'tree' && sums.tree8 !== scope.tree8) return;
    const sum = sums[whose];
    const owner = asOwner(whose, asRoleOfNodeName({ dotted: sum.of }));
    const { max } = sum.iron.ram.size;
    for (const key of [
      'iron.cpu.rate',
      'iron.ram.size',
      'proc.width',
    ] as const) {
      const figure = MECH_KEY_FIGURES[key].ofSum(around, whose);
      const top = key === 'iron.ram.size' ? max : null;
      if (figure === null && top === null) continue;
      setLook(owner, key, {
        node: `${sums.tree8} ${sum.node ?? '-'}`,
        now: figure === null ? null : asMechBudgetAmount({ value: figure }),
        max: top === null ? null : asMechBudgetAmount({ value: top }),
      });
    }
    const fill = owners.get(owner).ran.get(record.invoked.skill);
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
    whose: MechSumOwner['kind'],
  ): void => {
    const around = record.report?.around;
    const mech = asMechOfAddress({ address: record.invoked.skill });
    if (!around?.disk || !mech) return;
    if (!isMechRecordInScope({ record, scope })) return;
    const owner = asOwner(whose, mech);
    for (const key of ['iron.disk.size', 'iron.disk.rate'] as const) {
      const figure = MECH_KEY_FIGURES[key].ofSum(around, whose);
      if (figure === null) continue;
      setLook(owner, key, {
        node: record.tree,
        now: asMechBudgetAmount({ value: figure }),
        max: null,
      });
    }

    // its own dir, in each worktree by itself
    const own = record.report?.used.iron.disk?.size ?? null;
    if (own === null) return;
    const dir = owners
      .get(owner)
      .dirs.get(record.invoked.skill)
      .trees.get(record.tree);

    // by the clock, never by its letters: a stamp on the second has no `.000`, so as text it is after its half
    if (
      dir.seen !== null &&
      toMillisecondsSinceEpoch(record.occurredAt) <
        toMillisecondsSinceEpoch(dir.seen)
    )
      return;
    dir.bytes = asMechBudgetAmount({ value: own });
    dir.seen = record.occurredAt;
  };
  return {
    add: (record) => {
      if (record.kind !== 'invocation') return;
      for (const whose of ['role', 'repo'] as const) {
        setNodeAdded(record, whose);
        setDirsAdded(record, whose);
      }
    },
    addSumNow: ({ owner, tree8, node, ram }) =>
      setLook(owner, 'iron.ram.size', {
        node: `${tree8} ${node}`,
        now: ram.now === null ? null : asMechBudgetAmount({ value: ram.now }),
        max: ram.max === null ? null : asMechBudgetAmount({ value: ram.max }),
      }),
    addBoxNow: ({ skill, look }) => {
      const mech = asMechOfAddress({ address: skill });
      const { depth } = look.box.proc;
      if (!mech || depth.now === 'TASK 0') return;
      const { now } = look.box.iron.ram.size;
      for (const whose of ['role', 'repo'] as const)
        owners.get(asOwner(whose, mech)).keptUp.get(skill).ram +=
          now === null ? 0 : asMechBudgetAmount({ value: now });
    },
    near: ({ owner, values, skillsWithDisk }) =>
      SUM_KEYS_LISTED.flatMap((key): MechSumNear[] => {
        const most = asMechNodeMax({
          looks: owners.get(owner).sums.get(key).looks,
        });
        return [
          {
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
                    skills: skillsWithDisk.filter((skill) =>
                      isSkillOfOwner({ skill, owner }),
                    ),
                  }
                : { what: 'node' },
          },
        ];
      }),
    filled: () =>
      owners
        .all()
        .flatMap(({ owner, ran, keptUp, dirs }) => [
          {
            owner,
            ran: ran.all().sort((a, b) => b.ram - a.ram || b.count - a.count),
            keptUp: keptUp.all().sort((a, b) => b.ram - a.ram),
            dirs: dirs
              .all()
              .flatMap(({ skill, trees }) => [
                {
                  skill,
                  bytes: trees.all().reduce((sum, one) => sum + one.bytes, 0),
                },
              ])
              .sort((a, b) => b.bytes - a.bytes),
          },
        ])
        .filter(
          ({ ran, keptUp, dirs }) =>
            ran.length + keptUp.length + dirs.length > 0,
        )
        .sort((a, b) =>
          asNameToSort(a.owner).localeCompare(asNameToSort(b.owner)),
        ),
  };
};

const asOwner = (
  whose: MechSumOwner['kind'],
  { repo, role }: RoleLinkRef,
): MechSumOwner =>
  whose === 'repo' ? { kind: 'repo' } : { kind: 'role', role: { repo, role } };

const asNameToSort = (owner: MechSumOwner): string =>
  owner.kind === 'repo' ? '' : `${owner.role.repo}/${owner.role.role}`;

const isSkillOfOwner = (input: {
  skill: string;
  owner: MechSumOwner;
}): boolean => {
  const { skill, owner } = input;
  if (owner.kind === 'repo') return true;
  const mech = asMechOfAddress({ address: skill });
  return mech?.repo === owner.role.repo && mech.role === owner.role.role;
};

/** a role's node is named `<repo>.<role>`, and a role has no dot in its name */
const asRoleOfNodeName = (input: { dotted: string }): RoleLinkRef => {
  const at = input.dotted.lastIndexOf('.');
  return { repo: input.dotted.slice(0, at), role: input.dotted.slice(at + 1) };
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
