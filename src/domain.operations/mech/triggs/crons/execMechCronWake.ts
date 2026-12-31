import type { IsoTimeStamp } from 'iso-time';
import { toMillisecondsSinceEpoch } from 'iso-time';

import { daoMechCronTick } from '@src/access/daos/daoMechCronTick';
import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechCronTicksMissedRecord } from '@src/domain.objects/mech/MechCronTicksMissedRecord';
import { discoverSkillExecutables } from '@src/domain.operations/invoke/discoverSkillExecutables';
import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import {
  execMechInvocation,
  type MechInvocationRan,
} from '@src/domain.operations/mech/invocation/execMechInvocation';
import type { genMechTreePlaces } from '@src/domain.operations/mech/invocation/genMechTreePlaces';
import { getAllMechInvocationsAlive } from '@src/domain.operations/mech/invocation/getAllMechInvocationsAlive';
import type { MechLedgerCheck } from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import { setMechLedgerRecord } from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import { getOneSkillOfInvoke } from '@src/domain.operations/mech/manifest/getOneSkillOfInvoke';
import { asMechTriggsPaired } from '@src/domain.operations/mech/triggs/asMechTriggsPaired';
import { getOneMechTriggsView } from '@src/domain.operations/mech/triggs/getOneMechTriggsView';
import { getAllMechUnitsInstalled } from '@src/domain.operations/mech/triggs/units/getAllMechUnitsInstalled';
import { getOneMechTriggSight } from '@src/domain.operations/mech/triggs/units/getOneMechTriggSight';

import { asMechCronPeriod } from './asMechCronPeriod';
import { asMechCronTick, getMechCronTicksBetween } from './asMechCronTick';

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
  const all = getAllMechUnitsInstalled(places.tree).flatMap(
    ({ triggs }) => triggs,
  );
  const installed = all.find(({ trigg8 }) => trigg8 === input.trigg8);
  if (installed?.kind !== 'cron') return asEnd('unseen');
  const mechs = await getAllMechsOfRepo({}, cli);
  const view = await getOneMechTriggsView({ mechs }, cli);
  const declared =
    asMechTriggsPaired({
      installed: all,
      declared: view.declared,
    }).pairs.find((pair) => pair.installed === installed)?.declared ?? null;
  const sight = getOneMechTriggSight({ installed, declared, view });
  if (!declared || sight.word !== 'seen') return asEnd('unseen');
  const { skill, call } = getOneSkillOfInvoke({
    invoke: declared.invoke,
    skills: discoverSkillExecutables({ repoPath: cli.gitroot }),
  });
  const { period } = asMechCronPeriod({
    duration: installed.trigg.replace(/^cron:\/\//, ''),
  });
  if (!skill || !period) return asEnd('unseen');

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
    const { check } = setMechLedgerRecord({
      record: {
        kind: 'ticks-missed',
        occurredAt: at,
        observedAt: at,
        tree: places.tree.tree,
        invoked,
        ...of,
      },
      now: at,
    });
    checks.push(check);
  };
  const asCheck = (): MechLedgerCheck =>
    checks.includes('due') ? 'due' : 'not-due';
  const passed = tickLast
    ? getMechCronTicksBetween({ period, after: tickLast, until: tick })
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
        !all.some(({ trigg8 }) => trigg8 === one.trigg8)),
  );
  if (isAlive) {
    setMissed({ missed: passed, cause: 'last-invocation-alive' });
    return { word: 'missed', ran: null, check: asCheck() };
  }
  setMissed({ missed: passed - 1, cause: 'no-wake' });

  // the tick is its stdin, as `rhx get cron://… --output echo` would print it
  const ran = execMechInvocation({
    skill,
    args: call.args,
    trigg: {
      kind: 'cron',
      address,
      invoke: declared.invoke,
      role: installed.role,
      trigg8: installed.trigg8,
    },
    clone: null,
    stdin: {
      text: `${JSON.stringify({ exid: tick, kind: 'tick', body: null })}\n`,
    },
    stdout: 'inherit',
  });

  // those that came as it was at work are met too, or systemd would start it again back to back (F177)
  const tickNow = asMechCronTick({ period, at: getNow() });
  daoMechCronTick.set.upsert({ ...ref, tick: tickNow });
  setMissed({
    missed: getMechCronTicksBetween({ period, after: tick, until: tickNow }),
    cause: 'last-invocation-alive',
  });
  return { word: 'ran', ran, check: asCheck() };
};

const isMetBy = (input: { tick: IsoTimeStamp; last: IsoTimeStamp }): boolean =>
  toMillisecondsSinceEpoch(input.tick) <= toMillisecondsSinceEpoch(input.last);
