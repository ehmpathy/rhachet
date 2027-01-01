import {
  asIsoTimeStamp,
  type IsoDuration,
  type IsoTimeStamp,
  toMillisecondsSinceEpoch,
} from 'iso-time';

import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechBudgetFrom } from '@src/domain.objects/mech/MechBudgetKey';
import type { MechUnitKind } from '@src/domain.objects/mech/MechTriggInstalled';
import { discoverSkillExecutables } from '@src/domain.operations/invoke/discoverSkillExecutables';
import { asRoleAddress } from '@src/domain.operations/mech/address/asRoleAddress';
import { asTriggOfAddress } from '@src/domain.operations/mech/address/asTriggOfAddress';
import { asMechBudgetAmount } from '@src/domain.operations/mech/budget/asMechBudgetAmount';
import {
  getAllMechsOfRepo,
  type MechsOfRepo,
} from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { getOneMechLimitsFitted } from '@src/domain.operations/mech/budget/getOneMechLimitsFitted';
import { asMechLineText } from '@src/domain.operations/mech/text/asMechLineText';
import type { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';
import { asMechTriggsDeclared } from '@src/domain.operations/mech/triggs/asMechTriggsDeclared';
import {
  asMechTriggsPaired,
  type MechTriggPair,
} from '@src/domain.operations/mech/triggs/asMechTriggsPaired';
import { getAllMechUnitsInstalled } from '@src/domain.operations/mech/triggs/units/getAllMechUnitsInstalled';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { getHostUptimeMsOrNull } from '@src/infra/host/getHostUptimeMsOrNull';
import { isFileLocked } from '@src/infra/lock/isFileLocked';
import { asIsoDurationOfMs } from '@src/infra/time/asIsoDurationOfMs';

import { closeSync, constants, openSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import type { MechInvocationOfFile } from './asMechInvocationOfFile';
import { getAllMechInvocationsAlive } from './getAllMechInvocationsAlive';
import { getOneMechInvocationAgeMs } from './getOneMechInvocationAgeMs';

/**
 * .what = an invocation that began with no `time.wall`, and is under the one its skill has now
 */
export interface MechInvocationWalled {
  slug: string;
  skill: string;
  trigg: string;
  wall: IsoDuration;

  /** null on a box that can't say how long ago it booted */
  time: { since: IsoTimeStamp; age: IsoDuration; ends: IsoTimeStamp } | null;

  /** `now`: it was past that wall already, so its gate ends it at once */
  over: 'now' | 'later';
}

/**
 * .what = give each cron's and sock's invocation that began with no `time.wall` the one its skill has now
 * .why = one that hangs blocks each tick after it, and rhachet ends none that no one put a limit on. so the
 *   budget that cures the next one ends this one too, by one edit and one init (F227, F258)
 *
 * .note = its own gate ends it, whole and unstruck: a line in its file, and one signal
 * .note = a later init's wall takes the place of an earlier one's, and one taken out since is lifted here too
 * .note = a call has someone at it, and a hook has the brain's own limit: each is left alone
 */
export const setMechInvocationsWalled = async (
  input: { now: IsoTimeStamp },
  context: { cli: ContextCli; places: ReturnType<typeof genMechTreePlaces> },
): Promise<MechInvocationWalled[]> => {
  const { cli, places } = context;
  const { runtime, tree } = places;
  if (runtime === null) return [];
  const lacked = getAllMechInvocationsAlive({ runtime }).flatMap((one) => {
    const kind = asTriggOfAddress({ address: one.trigg }).trigg?.kind;
    return one.stage === 'at-work' &&
      one.wallAtStart === 'lacked' &&
      (kind === 'cron' || kind === 'sock')
      ? [{ one, kind }]
      : [];
  });
  if (lacked.length === 0) return [];

  // the triggs as declared now, and which of them each unit is
  const mechs = await getAllMechsOfRepo({}, cli);
  const triggs = asMechTriggsPaired({
    installed: getAllMechUnitsInstalled(tree).flatMap((unit) => unit.triggs),
    declared: asMechTriggsDeclared({
      roles: mechs.roles,
      skills: discoverSkillExecutables({ repoPath: cli.gitroot }),
    }),
  });

  const uptimeMs = getHostUptimeMsOrNull();
  const nowMs = toMillisecondsSinceEpoch(input.now);
  return lacked.flatMap(({ one, kind }): MechInvocationWalled[] => {
    const wall = getOneWallNow({ one, kind, mechs, triggs });
    const isGiven = setWallOfGate({
      path: join(runtime, 'invocations', one.slug),
      one,
      wall,
    });
    if (!isGiven || !wall) return [];
    const { slug, skill, trigg } = one;
    const ageMs =
      uptimeMs === null
        ? null
        : getOneMechInvocationAgeMs({ born: one.born, uptimeMs });
    return [
      {
        slug,
        skill,
        trigg,
        wall: asIsoDurationOfMs({ ms: wall.ms }),
        time:
          ageMs === null
            ? null
            : {
                since: asIsoTimeStamp(new Date(nowMs - ageMs)),
                age: asIsoDurationOfMs({ ms: ageMs }),
                ends: asIsoTimeStamp(new Date(nowMs - ageMs + wall.ms)),
              },
        over: ageMs !== null && ageMs >= wall.ms ? 'now' : 'later',
      },
    ];
  });
};

interface Wall {
  ms: number;
  from: MechBudgetFrom;
}

/**
 * .what = the wall that an invocation has by now: its own trigg's, by the name in its unit
 *
 * .note = where none has that name: the longest among its skill's triggs of that kind, and none where one of
 *   them has none. with no such trigg left, that of the skill itself (F282)
 */
const getOneWallNow = (input: {
  one: MechInvocationOfFile;
  kind: MechUnitKind;
  mechs: MechsOfRepo;
  triggs: ReturnType<typeof asMechTriggsPaired>;
}): Wall | null => {
  const { one, kind, triggs } = input;
  const { chosen } = input.mechs;
  const asWall = (
    of: Parameters<typeof getOneMechLimitsFitted>[0]['of'],
  ): Wall | null => {
    const limit = getOneMechLimitsFitted({ chosen, of })?.['time.wall'];
    return limit
      ? { ms: asMechBudgetAmount({ value: limit.value }), from: limit.from }
      : null;
  };
  const wallOf = ({ role, ...of }: MechTriggPair['declared']): Wall | null =>
    asWall({ ...of, role: asRoleAddress(role) });

  const own = triggs.pairs.find(
    ({ installed }) => installed.trigg8 === one.trigg8,
  );
  if (own) return wallOf(own.declared);

  const peers = [
    ...triggs.pairs.flatMap(({ declared }) => [declared]),
    ...triggs.declaredLeft,
  ].filter((peer) => peer.kind === kind && peer.skill === one.skill);
  const [first, ...others] = peers.flatMap((peer) => [wallOf(peer)]);
  if (first === undefined)
    return asWall({
      skill: one.skill,
      trigg: one.trigg,
      invoke: null,
      role: null,
    });
  return others.reduce(
    (most, next) => (most && next ? (next.ms > most.ms ? next : most) : null),
    first,
  );
};

/**
 * .what = write the wall into the invocation's file, and have its gate read it; false where that gate is over
 *
 * .note = the file is never made here: with it gone, so is the invocation
 * .note = the gate's pid is the last part of the slug. it is that gate's for as long as the file is locked
 */
const setWallOfGate = (input: {
  path: string;
  one: MechInvocationOfFile;
  wall: Wall | null;
}): boolean => {
  const { path, one, wall } = input;
  const has = one.limits['time.wall'] ?? null;
  if (has?.count === wall?.ms) return true;
  try {
    const file = openSync(path, constants.O_WRONLY | constants.O_APPEND);
    try {
      const fields = wall ? [String(wall.ms), wall.from] : ['-', '-'];
      writeSync(
        file,
        asMechLineText({ fields: ['value', 'time.wall', ...fields] }),
      );
    } finally {
      closeSync(file);
    }
    if (!isFileLocked({ path })) return false;
    process.kill(Number(one.slug.split('-').at(-1)), 'SIGUSR1');
    return true;
  } catch (error) {
    const code = asErrnoCode({ error });
    if (code === 'ENOENT' || code === 'ESRCH') return false;
    throw error;
  }
};
