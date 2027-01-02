import type { IsoTimeStamp } from 'iso-time';
import { toMillisecondsSinceEpoch } from 'iso-time';

import { daoMechCronTick } from '@src/access/daos/daoMechCronTick';
import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechCronTicksMissedRecord } from '@src/domain.objects/mech/MechCronTicksMissedRecord';
import {
  execMechInvocation,
  type MechInvocationRan,
} from '@src/domain.operations/mech/invocation/execMechInvocation';
import { getAllMechInvocationsAlive } from '@src/domain.operations/mech/invocation/getAllMechInvocationsAlive';
import type { MechLedgerCheck } from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import { setMechLedgerRecord } from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import type { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';
import { getAllMechTriggsSighted } from '@src/domain.operations/mech/triggs/getAllMechTriggsSighted';
import { withDiskRefusalAsNull } from '@src/infra/filesystem/withDiskRefusalAsNull';

import { asMechCronPeriod } from './asMechCronPeriod';
import { asMechCronTick } from './asMechCronTick';
import { asMechCronTickLine } from './asMechCronTickLine';
import { getOneMechCronTickCount } from './getOneMechCronTickCount';

/**
 * .what = what one wake of a cron came to
 *
 * .note = `unseen`: what it is to run can't be told from here, or no one alive has its role. so no tick is met,
 *   and the first wake that sees it again runs once
 * .note = `met-before`: a timer wakes more often than some periods, and once more as a long invocation ends
 * .note = `missed`: an invocation of it is alive, or its last tick was lost
 */
export type MechCronWoke =
  | { word: 'unseen' | 'met-before' | 'missed'; ran: null }
  | { word: 'ran'; ran: MechInvocationRan };

/**
 * .what = one wake of a cron: its skill is invoked where a tick is owed, and each tick that it isn't for is on record
 * .why = a tick is met once, whenever its timer comes, and never two at once (`[i005]`)
 *
 * .note = systemd never starts a second wake of one unit. so two of one cron are never at this at once
 * .note = it changes no unit, whatever it finds (F216)
 * .note = `check` says whether the ledger's size is due for a look
 */
export const execMechCronWake = async (
  input: { trigg8: string },
  context: {
    cli: ContextCli;
    places: ReturnType<typeof genMechTreePlaces>;

    /** asked more than once: an invocation may take hours */
    getNow: () => IsoTimeStamp;
  },
): Promise<MechCronWoke & { check: MechLedgerCheck }> => {
  const { cli, places, getNow } = context;
  const now = getNow();
  const asEnd = (word: 'unseen' | 'met-before') =>
    ({ word, ran: null, check: 'not-due' }) as const;

  // which one it is, and what its role says of it by now
  const { triggs } = await getAllMechTriggsSighted(places, cli);
  const found = triggs.find(
    ({ installed: { trigg8 } }) => trigg8 === input.trigg8,
  );
  if (found?.sight !== 'seen' || found.installed.kind !== 'cron')
    return asEnd('unseen');
  const { installed, declared, skill, args } = found;
  const { period } = asMechCronPeriod({
    duration: installed.trigg.replace(/^cron:\/\//, ''),
  });
  if (!period) return asEnd('unseen');

  // was this tick met?
  const ref = { tree: places.tree.tree, trigg8: installed.trigg8 };
  const tick = asMechCronTick({ period, at: now });
  const { tick: tickLast } = daoMechCronTick.get(ref);
  if (tickLast && isMetBy({ tick, last: tickLast })) return asEnd('met-before');

  // each that no invocation is for has a word on the ledger
  const address: `cron://${string}` = `cron://${period}`;
  const invoked: MechCronTicksMissedRecord['invoked'] = {
    skill: installed.skill,
    trigg: address,
    invoke: declared.invoke,
    trigg8: installed.trigg8,
  };
  const checks: MechLedgerCheck[] = [];
  const setMissed = (
    of: Pick<MechCronTicksMissedRecord, 'missed' | 'cause'>,
  ): void => {
    if (of.missed === 0) return;
    const at = getNow();

    // a disk that won't take it costs that record alone, and never the tick that is owed
    const done = withDiskRefusalAsNull(() =>
      setMechLedgerRecord({
        record: {
          kind: 'ticks-missed',
          occurredAt: at,
          observedAt: at,
          tree: places.tree.tree,
          invoked,
          ...of,
        },
        now: at,
      }),
    );
    if (done) checks.push(done.check);
  };
  const asCheck = (): MechLedgerCheck =>
    checks.includes('due') ? 'due' : 'not-due';
  const passed = tickLast
    ? getOneMechCronTickCount({ period, after: tickLast, until: tick })
    : 1;
  daoMechCronTick.set.upsert({ ...ref, tick });

  // a last tick that is lost is as a new cron's: this one may have been met, so it waits for the next
  if (!tickLast) {
    setMissed({ missed: 1, cause: 'no-wake' });
    return { word: 'missed', ran: null, check: asCheck() };
  }

  // an invocation outlives its wake and its unit. so one of an older name counts, by the skill it is at (F278, F282)
  const isAlive = getAllMechInvocationsAlive(places).some(
    (one) =>
      one.trigg8 === installed.trigg8 ||
      (one.skill === installed.skill &&
        one.trigg.startsWith('cron://') &&
        !triggs.some((peer) => peer.installed.trigg8 === one.trigg8)),
  );
  if (isAlive) {
    setMissed({ missed: passed, cause: 'last-invocation-alive' });
    return { word: 'missed', ran: null, check: asCheck() };
  }
  setMissed({ missed: passed - 1, cause: 'no-wake' });

  // the tick is its stdin, as `rhx get cron://… --output echo` would print it
  const ran = execMechInvocation({
    skill,
    args,
    trigg: {
      kind: 'cron',
      address,
      invoke: declared.invoke,
      role: installed.role,
      trigg8: installed.trigg8,
    },
    clone: null,
    stdin: { text: `${asMechCronTickLine({ tick })}\n` },
    stdout: 'inherit',
  });

  // those that came as it was at work are met too, or systemd would start it again back to back (F177)
  const tickNow = asMechCronTick({ period, at: getNow() });
  daoMechCronTick.set.upsert({ ...ref, tick: tickNow });
  setMissed({
    missed: getOneMechCronTickCount({ period, after: tick, until: tickNow }),
    cause: 'last-invocation-alive',
  });
  return { word: 'ran', ran, check: asCheck() };
};

const isMetBy = (input: { tick: IsoTimeStamp; last: IsoTimeStamp }): boolean =>
  toMillisecondsSinceEpoch(input.tick) <= toMillisecondsSinceEpoch(input.last);
