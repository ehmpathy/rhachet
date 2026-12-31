import { MalfunctionError } from 'helpful-errors';
import type { IsoTimeStamp } from 'iso-time';

import { daoMechCronTick } from '@src/access/daos/daoMechCronTick';
import type { ContextCli } from '@src/domain.objects/ContextCli';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechSockEventRecord } from '@src/domain.objects/mech/MechSockEventRecord';
import type {
  MechTriggInstalled,
  MechUnitKind,
} from '@src/domain.objects/mech/MechTriggInstalled';
import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { asMechLockPath } from '@src/domain.operations/mech/invocation/asMechLockPath';
import { asPathWithoutMechRefuse } from '@src/domain.operations/mech/invocation/asPathWithoutMechRefuse';
import { genMechTreePlaces } from '@src/domain.operations/mech/invocation/genMechTreePlaces';
import { asMechTriggMarks } from '@src/domain.operations/mech/triggs/asMechTriggMarks';
import { asMechCronPeriod } from '@src/domain.operations/mech/triggs/crons/asMechCronPeriod';
import { asMechCronTick } from '@src/domain.operations/mech/triggs/crons/asMechCronTick';
import { getOneMechTriggsView } from '@src/domain.operations/mech/triggs/getOneMechTriggsView';
import { getAllMechSocksOwed } from '@src/domain.operations/mech/triggs/socks/getAllMechSocksOwed';
import { setMechSockEventsOfGone } from '@src/domain.operations/mech/triggs/socks/setMechSockEventsOfGone';
import { setMechSocksAsked } from '@src/domain.operations/mech/triggs/socks/setMechSocksAsked';
import { asDiskRefusalOrNull } from '@src/infra/filesystem/asDiskRefusalOrNull';
import { isProgramOnPath } from '@src/infra/host/isProgramOnPath';
import { withFileLock } from '@src/infra/lock/withFileLock';
import { delAllSystemdUnits } from '@src/infra/systemd/delAllSystemdUnits';
import { getAllSystemdUnits } from '@src/infra/systemd/getAllSystemdUnits';
import {
  getOneSystemdUserReach,
  type SystemdUserReach,
} from '@src/infra/systemd/getOneSystemdUserReach';
import { setAllSystemdUnits } from '@src/infra/systemd/setAllSystemdUnits';

import { randomBytes } from 'node:crypto';
import { asMechTriggsPlan, type MechTriggStep } from './asMechTriggsPlan';
import { asMechUnitsOfTriggs } from './asMechUnitsOfTriggs';
import { asMechUnitTexts } from './asMechUnitTexts';
import {
  getAllMechUnitsInstalled,
  type MechUnitInstalled,
} from './getAllMechUnitsInstalled';
import { setMechSockLinks } from './setMechSockLinks';

/**
 * .what = what a sync of a worktree's crons and socks came to
 */
export interface MechUnitsSynced {
  /** what it was to do with each, done or not; none where no look could be had */
  steps: MechTriggStep[];

  /** how long this box wakes them for; null where systemd had no need to be asked */
  reach: SystemdUserReach['word'] | null;

  /** why it isn't all done; null where it is */
  lack: string | null;

  /** each sock that was asked to run what it owes, and that no one answered at */
  unheard: MechSockEventRecord['trigg'][];
}

/**
 * .what = a worktree's units, in step with what its roles declare and who has them
 * .why = one operation makes and takes away each, whoever calls: an init, an enroll, a clone's exit. so a unit
 *   is there for as long as someone reads it, and none is there twice (F192)
 *
 * .note = never a throw for what systemd, a peer, or the disk does: it is `lack`, for its caller to say. each
 *   call to systemd has its bound, and one past it ends this sync, and the next one goes on from there (F229)
 * .note = a unit whose `PATH` alone differs is left as it is, or two shells would write each other's again at
 *   each init. it is written again where its own leads to no node, or its kind was asked for by name (F188)
 * .note = each sock that owes an event is then asked to run it, since a wake may have been cut off midway. an exit asks for
 *   no more tries, as it only takes away (F128)
 */
export const syncMechUnits = async (
  input: {
    /** an exit is of one clone, once it is over */
    by: 'init' | 'enroll' | 'exit';

    /** the kinds that were asked for by name, and no other is touched; none → all of them */
    named: MechUnitKind[];
  },
  context: ContextCli & { path: string; getNow: () => IsoTimeStamp },
): Promise<MechUnitsSynced> => {
  const places = genMechTreePlaces(context);
  const { tree, runtime } = places;
  const done: MechUnitsSynced = {
    steps: [],
    reach: null,
    lack: null,
    unheard: [],
  };
  const ask = {
    path: asPathWithoutMechRefuse(context),
    wait: MECH_BUILTIN_LIMITS.box.unitWait,
  };
  const isOfThis = ({ kind }: { kind: MechUnitKind }): boolean =>
    input.named.length === 0 || input.named.includes(kind);

  const syncUnits = async (): Promise<void> => {
    // what is installed, and what is to be done with each
    const installed = getAllMechUnitsInstalled(tree);
    const view = await getOneMechTriggsView(
      { mechs: await getAllMechsOfRepo({}, context) },
      context,
    );
    const plan = asMechTriggsPlan({
      installed: installed.flatMap(({ triggs }) => triggs),
      view,
      by: input.by === 'init' ? 'init' : 'clone',
    });
    done.steps = plan.filter((step) =>
      isOfThis('declared' in step ? step.declared : step.installed),
    );

    // each file as it is to be, of those kinds that this one is for
    const units = asMechUnitsOfTriggs({
      triggs: done.steps.flatMap(getAllTriggsNext),
    });
    const texts = units.flatMap((unit) => {
      const path = getOnePathOf({ unit, installed, named: input.named }, ask);
      return asMechUnitTexts({ tree, unit, path });
    });
    const namesOfOthers = installed
      .filter((unit) => !isOfThis(unit))
      .flatMap(({ file }) => [asNameOfUnit(file)]);
    const goes = getAllSystemdUnits({ prefix: `rhachet-${tree.tree8}-` })
      .flatMap(({ name }) => [name])
      .filter(
        (name) =>
          !texts.some((text) => text.name === name) &&
          !namesOfOthers.includes(asNameOfUnit(name)),
      );
    if (texts.length === 0 && goes.length === 0) return;

    // a box may have no systemd to wake them
    const reach = await getOneSystemdUserReach(ask);
    done.reach = reach.word;
    done.lack = reach.why;
    if (reach.word === 'none') return;

    // a new cron waits for its first tick, so its last one is there before its timer is
    for (const { kind, trigg, triggs } of units) {
      const [first] = triggs;
      const { period } = asMechCronPeriod({
        duration: trigg.replace(/^cron:\/\//, ''),
      });
      if (kind !== 'cron' || !first || !period) continue;
      daoMechCronTick.set.findsert({
        tree: tree.tree,
        trigg8: first.trigg8,
        tick: asMechCronTick({ period, at: context.getNow() }),
      });
    }
    await setAllSystemdUnits({ units: texts }, ask);
    await delAllSystemdUnits({ names: goes }, ask);
    if (isOfThis({ kind: 'sock' }))
      await setMechSockLinks({ units }, { tree, ...ask });
    for (const step of done.steps)
      if (step.word === 'go')
        daoMechCronTick.del({
          tree: tree.tree,
          trigg8: step.installed.trigg8,
        });
  };

  // with its units as they are to be, what no one will serve is given up on, and what is owed may run
  const socks = { cli: context, places, getNow: context.getNow };
  const sync = async (): Promise<{ toAsk: MechUnitsSynced['unheard'] }> => {
    await syncUnits();
    if (done.lack !== null || !isOfThis({ kind: 'sock' })) return { toAsk: [] };
    const { toAsk } = await setMechSockEventsOfGone({}, socks);
    if (input.by === 'exit') return { toAsk };
    return {
      toAsk: getAllMechSocksOwed({ tree }).flatMap(({ trigg }) => [trigg]),
    };
  };

  // one at a time here, each by what the last one left. with no runtime dir there is no systemd to ask either
  try {
    const { toAsk } = await (runtime === null
      ? sync()
      : withFileLock(
          {
            path: asMechLockPath({
              dir: runtime,
              of: { kind: 'units', name: '*' },
            }),
            // someone's terminal waits for an exit, and the next sync does what this one couldn't
            wait:
              input.by === 'exit'
                ? MECH_BUILTIN_LIMITS.box.lockWait
                : MECH_BUILTIN_LIMITS.box.unitWait,
          },
          sync,
        ));

    // a sock starts bun to answer, so it is asked once the next sync may go on
    const { unheard } = await setMechSocksAsked({ triggs: toAsk }, socks);
    done.unheard = unheard;
  } catch (error) {
    const isDisk = asDiskRefusalOrNull({ error }) !== null;
    if (!(error instanceof Error)) throw error;
    if (!isDisk && !(error instanceof MalfunctionError)) throw error;
    done.lack = asLackOfFault(error);
  }
  return done;
};

/**
 * .what = one step of the plan → the triggs that are installed once it is done: one, or none
 */
const getAllTriggsNext = (step: MechTriggStep): MechTriggInstalled[] => {
  if (step.word === 'stay') return [step.installed];
  if (step.word === 'rewrite') return [step.next];
  if (step.word !== 'add') return [];
  const { trigg, kind, role, skill } = step.declared;
  return [
    {
      trigg8: randomBytes(4).toString('hex'),
      trigg,
      kind,
      role,
      skill,
      ...asMechTriggMarks({ declared: step.declared }),
      carrier: step.carrier,
    },
  ];
};

/**
 * .what = the `PATH` a unit is to have: the one it was installed with, for as long as that is of use
 */
const getOnePathOf = (
  input: {
    unit: ReturnType<typeof asMechUnitsOfTriggs>[number];
    installed: MechUnitInstalled[];
    named: MechUnitKind[];
  },
  context: { path: string },
): string => {
  const { unit, installed, named } = input;
  if (named.includes(unit.kind)) return context.path;
  const path = installed.find((one) =>
    one.triggs.some(({ trigg8 }) =>
      unit.triggs.some((trigg) => trigg.trigg8 === trigg8),
    ),
  )?.path;
  return path !== undefined && isProgramOnPath({ program: 'node', path })
    ? path
    : context.path;
};

/** a unit's files, `<name>.timer` and `<name>.service`, or `<name>.socket` and `<name>@.service`, by one name */
const asNameOfUnit = (file: string): string => file.replace(/@?\.\w+$/, '');

/** its first line, and what systemd itself said, where it did */
const asLackOfFault = (error: Error): string => {
  const [headline = ''] = error.message.split('\n');
  const stderr: unknown =
    error instanceof MalfunctionError ? error.metadata?.['stderr'] : null;
  const said = typeof stderr === 'string' && stderr !== '' ? `, ${stderr}` : '';
  return `${headline.replace(/^\S+ \w*Error: /, '')}${said}`;
};
