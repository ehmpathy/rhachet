import { type IsoTimeStamp, toMillisecondsSinceEpoch } from 'iso-time';

import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';
import {
  getAllMechInvocationsAliveSince,
  type MechInvocationAliveSince,
} from '@src/domain.operations/mech/invocation/getAllMechInvocationsAliveSince';
import {
  getAllMechQuarantinesSeen,
  type MechQuarantineSeen,
} from '@src/domain.operations/mech/quarantine/getAllMechQuarantinesSeen';
import { genLookupMade } from '@src/utils/genLookupMade';

import type { RoleTriggFound } from './getAllRoleTriggsOfRepo';

/**
 * .what = which skill runs, on what, by which call; two of one skill on one trigg differ by their calls
 */
type MechRun = {
  /** null where the call leads to no skill */
  skill: string | null;
  trigg: string;

  /** null where a person called it: what they typed is not kept */
  invoke: string | null;
};

/**
 * .what = a skill on a trigg, as it went last, and what refuses it now
 *
 * .note = `gone`: it ran here in the span, and no role here declares it any more
 */
export type MechTriggSeen = {
  /** the last one of the span; null where there was none */
  last: MechInvocationRecord | null;

  /** those that are at it now, the oldest first: no ledger has one of these yet */
  alive: MechInvocationAliveSince[];
  quarantines: MechQuarantineSeen[];
} & (
  | { kind: 'declared'; run: RoleTriggFound }
  | { kind: 'by-hand' | 'gone'; run: MechRun }
);

/**
 * .what = what runs at one address, a skill's or a trigg's: how the last of each ended, and what refuses it now
 * .why = whoever wonders about one hook, one schedule, or one skill asks by its address alone
 *
 * .note = a skill may be called by hand at any time, so that is told of each, with a call or with none yet
 */
export const getAllMechTriggsSeen = async (
  input: {
    address: string;
    triggs: RoleTriggFound[];
    since: IsoTimeStamp;
    now: IsoTimeStamp;
  },
  context: {
    tree: { tree: string; tree8: string };

    /** null on a box with no runtime dir, where naught is refused */
    dir: MechTreeDir | null;
  },
): Promise<MechTriggSeen[]> => {
  const { address, since, now } = input;
  const { tree, dir } = context;
  const isOf = (one: { skill: string | null; trigg: string }): boolean =>
    one.skill === address || one.trigg === address;

  // the last of each
  const runs = genLookupMade<
    MechRun,
    { run: MechRun } & Pick<MechTriggSeen, 'last' | 'alive'>
  >({ make: (run) => ({ run, last: null, alive: [] }) });
  const declared = input.triggs.filter(isOf).flatMap((run) => {
    const { skill, trigg, invoke } = run;
    return [{ run, seen: runs.get({ skill, trigg, invoke }) }];
  });
  if (address.startsWith('skill://'))
    runs.get({ skill: address, trigg: 'call', invoke: null });
  await daoMechLedger.get.all(
    { since, until: now, scope: { kind: 'tree', ...tree } },
    (record) => {
      if (record.kind !== 'invocation' || !isOf(record.invoked)) return;
      const { skill, trigg } = record.invoked;
      const invoke = 'invoke' in record.invoked ? record.invoked.invoke : null;
      const seen = runs.get({ skill, trigg, invoke });

      // by moment, never as text: `00Z` sorts after `00.500Z`
      const at = toMillisecondsSinceEpoch(record.occurredAt);
      if (!seen.last || toMillisecondsSinceEpoch(seen.last.occurredAt) <= at)
        seen.last = record;
    },
  );

  // whoever is at it now
  const runtime = dir?.dir ?? null;
  for (const one of getAllMechInvocationsAliveSince({ now }, { runtime })) {
    const { skill, trigg, invoke } = one;
    if (isOf(one)) runs.get({ skill, trigg, invoke }).alive.push(one);
  }

  // what refuses it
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
  const quarantinesOf = (run: MechRun): MechQuarantineSeen[] =>
    quarantines.filter(
      (one) =>
        one.kind === 'named' &&
        (one.reach.skill === null || one.reach.skill === run.skill) &&
        (one.reach.trigg === null || one.reach.trigg === run.trigg),
    );

  const ofDeclared = new Set(declared.flatMap(({ seen }) => [seen]));
  return [
    ...declared.flatMap(({ run, seen }): MechTriggSeen[] => [
      {
        kind: 'declared',
        run,
        last: seen.last,
        alive: seen.alive,
        quarantines: quarantinesOf(run),
      },
    ]),
    ...runs.all().flatMap((seen): MechTriggSeen[] =>
      ofDeclared.has(seen)
        ? []
        : [
            {
              kind: seen.run.trigg === 'call' ? 'by-hand' : 'gone',
              ...seen,
              quarantines: quarantinesOf(seen.run),
            },
          ],
    ),
  ];
};
