import type { IsoDuration, IsoTimeStamp } from 'iso-time';

import { daoMechNotice } from '@src/access/daos/daoMechNotice';
import type { MechBudgetKey } from '@src/domain.objects/mech/MechBudgetKey';
import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import type {
  MechInvocationReport,
  MechInvoked,
} from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechNotice } from '@src/domain.objects/mech/MechNotice';
import { asMechRecordText } from '@src/domain.operations/mech/ledger/asMechRecordText';
import { asMechRecordTree } from '@src/domain.operations/mech/ledger/asMechRecordTree';
import {
  type MechLedgerCheck,
  setMechLedgerRecord,
} from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import { asMechLossText } from '@src/domain.operations/mech/text/asMechLossText';
import { asDiskRefusalOrNull } from '@src/infra/filesystem/asDiskRefusalOrNull';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getHomeDir } from '@src/infra/getHomeDir';

import { loadavg } from 'node:os';
import { join } from 'node:path';
import type { MechGateTrigg } from './gate/asMechGateArgs';
import { getOneActorOfClone } from './getOneActorOfClone';

/**
 * .what = the record of an invocation that no gate watched, and the notice where a budget would have bound it
 * .why = on such a box naught else says that it ran, nor that its limits were off (`[i006]`)
 *
 * .note = a write that the disk won't take is noted as lost, and undoes naught: the skill has run by then
 */
export const setMechInvocationUnwatched = (
  input: {
    skill: string;
    trigg: MechGateTrigg;
    clone: string | null;
    outcome: MechInvocationOutcome;

    /** how long it ran; null where it never began */
    wall: IsoDuration | null;

    /** each key that would have bound it */
    unkept: MechBudgetKey[];

    /** what its caller was told of that; null where naught would have bound it */
    text: string | null;
    now: IsoTimeStamp;
  },
  context: {
    tree: { tree: string; tree8: string };

    /** null on a box with no runtime dir */
    runtime: string | null;
  },
): { slug: string; check: MechLedgerCheck } => {
  const { skill, clone, now, text } = input;
  const slug = genSlugOfNow();
  const { tree, runtime } = context;
  const setNotice = (notice: MechNotice): void => {
    try {
      daoMechNotice.set({ place: { tree: tree.tree, runtime }, notice });
    } catch (error) {
      // inside a disk fence neither place may be written, and whoever ran it has the text all the same
      if (asDiskRefusalOrNull({ error }) === null) throw error;
    }
  };
  if (text !== null)
    setNotice({
      kind: 'invocation-unwatched',
      occurredAt: now,
      skill,
      clone,
      text,
    });
  const actor = getOneActorOfClone({ clone, tree: tree.tree });
  try {
    const { check } = setMechLedgerRecord({
      now,
      record: {
        kind: 'invocation',
        occurredAt: now,
        observedAt: now,
        tree: asMechRecordTree(tree),
        slug,
        invoked: asInvoked(input),
        invoker: {
          actor: actor && asMechRecordText({ text: actor, of: 'actor' }),
          clone,
        },
        outcome: input.outcome,
        strike: null,
        waited: null,
        report: input.wall === null ? null : asReport(input),
        overhead: null,
      },
    });
    return { slug, check };
  } catch (error) {
    const cause = asDiskRefusalOrNull({ error });
    if (cause === null) throw error;
    setNotice({
      kind: 'write-lost',
      occurredAt: now,
      skill,
      text: asMechLossText({
        skill,
        what: 'record',
        dir: join(getHomeDir(), '.rhachet/ledger'),
        cause,
      }),
    });
    return { slug, check: 'not-due' };
  }
};

const asInvoked = (input: {
  skill: string;
  trigg: MechGateTrigg;
}): MechInvoked => {
  const { trigg } = input;
  const skill = asMechRecordText({ text: input.skill, of: 'skill' });
  if (trigg.kind === 'call') return { skill, trigg: 'call' };
  const invoke = asMechRecordText({ text: trigg.invoke, of: 'invoke' });

  // an address is cut at its end alone, so its scheme is there still
  const named = asMechRecordText({ text: trigg.address, of: 'trigg' });
  if (trigg.kind === 'hook')
    return {
      skill,
      trigg: `hook://${named.slice('hook://'.length)}`,
      invoke,
    };
  return {
    skill,
    trigg: `${trigg.kind}://${named.slice(`${trigg.kind}://`.length)}`,
    invoke,
    trigg8: trigg.trigg8,
  };
};

/** its wall, and how busy the box was: no more can be read of what no gate watched */
const asReport = (input: {
  wall: IsoDuration | null;
  unkept: MechBudgetKey[];
}): MechInvocationReport => ({
  used: {
    time: { wall: input.wall, cpu: null },
    iron: { ram: { size: { max: null, cache: null } }, disk: null },
    proc: { width: null, depth: { max: null } },
  },
  slowed: { byBudget: {}, byBox: null },
  cleanup: { left: [], freed: null },
  unkept: input.unkept,
  around: { load1: loadavg()[0] ?? null, sums: null, box: null, disk: null },
});

/** in the form that the gate has, so a reader tells no difference: `slug_of_now`, in `life.rs` */
const genSlugOfNow = (): string => {
  const boot = getFileContentOrNull({
    path: '/proc/sys/kernel/random/boot_id',
  });
  return `${boot?.slice(0, 8) ?? '00000000'}-${process.hrtime.bigint()}-${process.pid}`;
};
