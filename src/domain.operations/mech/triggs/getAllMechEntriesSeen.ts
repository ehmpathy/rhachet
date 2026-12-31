import type { IsoTimeStamp } from 'iso-time';

import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';
import {
  getAllMechQuarantinesSeen,
  type MechQuarantineSeen,
} from '@src/domain.operations/mech/quarantine/getAllMechQuarantinesSeen';

import type { RoleTriggFound } from './getAllRoleTriggsOfRepo';

/**
 * .what = a skill on a trigg, as it went last, and whether it is refused now
 */
export interface MechEntrySeen {
  /** null for one whose call leads to no skill: its entry says why */
  skill: string | null;
  trigg: string;

  /** null where it was called by hand, or where no entry here has it any more */
  entry: RoleTriggFound | null;

  /** the last one of the span; null where there was none */
  last: MechInvocationRecord | null;
  quarantines: MechQuarantineSeen[];
}

/**
 * .what = what runs at one address, a skill's or a trigg's: each entry, how its last invocation ended, and
 *   what refuses it now
 * .why = whoever wonders about one hook, one schedule, or one skill asks by its address alone
 *
 * .note = what ran here in the span with no entry of now is there too: a call by hand, or an entry since gone
 */
export const getAllMechEntriesSeen = async (
  input: {
    address: string;
    entries: RoleTriggFound[];
    since: IsoTimeStamp;
    now: IsoTimeStamp;
  },
  context: {
    tree: { tree: string; tree8: string };

    /** null on a box with no runtime dir, where naught is refused */
    dir: MechTreeDir | null;
  },
): Promise<MechEntrySeen[]> => {
  const { address, since, now } = input;
  const { tree, dir } = context;
  const isOf = (one: { skill: string | null; trigg: string }): boolean =>
    one.skill === address || one.trigg === address;
  const entries = input.entries.filter(isOf);

  // the last of each: two entries of one skill on one trigg are told apart by their calls
  const lasts: Record<string, MechInvocationRecord> = Object.create(null);
  await daoMechLedger.get.all(
    { since, until: now, tree: { path: tree.tree, tree8: tree.tree8 } },
    (record) => {
      if (record.kind !== 'invocation' || !isOf(record.invoked)) return;
      const key = asKey(record.invoked);
      const prior = lasts[key];
      if (!prior || prior.occurredAt <= record.occurredAt) lasts[key] = record;
    },
  );
  const quarantines = dir
    ? getAllMechQuarantinesSeen(
        {
          pick: { skill: null, trigg: null, clone: null },
          scope: 'tree',
          now,
        },
        { tree: dir },
      )
    : [];
  const quarantinesOf = (one: { skill: string | null; trigg: string }) =>
    quarantines.filter(
      ({ reach }) =>
        reach !== null &&
        (reach.skill === null || reach.skill === one.skill) &&
        (reach.trigg === null || reach.trigg === one.trigg),
    );

  // a skill may be called by hand at any time, so whether that is refused is told with no call yet
  const byHand = { skill: address, trigg: 'call' };
  const isUncalled = address.startsWith('skill://') && !lasts[asKey(byHand)];

  const keysOfEntries = new Set(entries.flatMap((one) => [asKey(one)]));
  return [
    ...entries.flatMap((entry) => {
      const { skill, trigg } = entry;
      return [
        {
          skill,
          trigg,
          entry,
          last: lasts[asKey(entry)] ?? null,
          quarantines: quarantinesOf(entry),
        },
      ];
    }),
    ...(isUncalled
      ? [
          {
            ...byHand,
            entry: null,
            last: null,
            quarantines: quarantinesOf(byHand),
          },
        ]
      : []),
    ...Object.entries(lasts).flatMap(([key, last]) => {
      if (keysOfEntries.has(key)) return [];
      const { skill, trigg } = last.invoked;
      return [
        {
          skill,
          trigg,
          entry: null,
          last,
          quarantines: quarantinesOf(last.invoked),
        },
      ];
    }),
  ];
};

const asKey = (one: {
  skill: string | null;
  trigg: string;
  invoke?: string;
}): string => [one.skill ?? '', one.trigg, one.invoke ?? ''].join('\n');
