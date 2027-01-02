import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechNoticeFact } from '@src/domain.objects/mech/MechNoticeFact';
import { asMechLockPath } from '@src/domain.operations/mech/tree/asMechLockPath';
import { asMechTriggsPlan } from '@src/domain.operations/mech/triggs/units/asMechTriggsPlan';
import { isProgramOnPath } from '@src/infra/host/isProgramOnPath';
import { isFileLocked } from '@src/infra/lock/isFileLocked';
import { getOneSystemdUserReach } from '@src/infra/systemd/getOneSystemdUserReach';

import type { MechNoticeLook } from './genMechNoticeLook';
import {
  getAllMechHooksNotInstalled,
  type MechTriggNotInstalled,
} from './getAllMechHooksNotInstalled';

/**
 * .what = each trigg that an init here would add, change, or take away by a ban, and what to do about it
 * .why = a trigg is edited in a file, and installed by an init. so between the two it does naught, and only a
 *   stop can say so
 *
 * .note = at a stop alone: a boot comes right after an init, as often as not
 * .note = where this box can't wake a unit, an init would be for naught, so those aren't told
 * .note = while git is midway naught is told. an init there would write what an older commit has (F277, F285)
 */
export const getAllMechNoticesOfTriggsNotInstalled = async (
  look: MechNoticeLook,
): Promise<MechNoticeFact[]> => {
  if (look.moment === 'boot' || look.view.git) return [];
  const units = getAllOfUnits(look);
  const reach =
    units.length === 0
      ? null
      : await getOneSystemdUserReach({
          path: look.path,
          wait: MECH_BUILTIN_LIMITS.hooks.hookUnitWait,
        });

  // one that is silent may be busy, and an init waits for it longer than a stop can
  const isForNaught = reach?.word === 'none' && reach.silentFor === null;
  const found = [
    ...(isForNaught ? [] : units),
    ...(await getAllMechHooksNotInstalled(look)),
  ];

  // where an init would take some away too, this may be an older commit, and no one can tell but whoever is on it
  const counts = {
    adds: found.filter(({ word }) => word === 'add' || word === 'edited')
      .length,
    goes: found.filter(({ word }) => word === 'goes').length,
  };
  return found.flatMap((one): MechNoticeFact[] => {
    if (one.word === 'goes') return [];
    const { trigg, role, runs, word } = one;
    return [
      {
        about: [word, trigg, runs, role.repo, role.role].join('\n'),
        lastAsk: null,
        to: 'brain',
        stand: 'tell',
        files: [],
        whose: { kind: 'roles', roles: [role], ifNone: 'no-one' },
        said: {
          kind: 'node',
          node: {
            text: `${trigg} · ${runs}`,
            below: asCure({ word, trigg, counts }, look),
          },
        },
      },
    ];
  });
};

const getAllOfUnits = (look: MechNoticeLook): MechTriggNotInstalled[] => {
  if (look.platform !== 'linux') return [];
  const { runtime } = look.places;
  const isSyncAtWork =
    runtime !== null &&
    isFileLocked({
      path: asMechLockPath({ dir: runtime, of: { kind: 'units', name: '*' } }),
    });
  if (isSyncAtWork) return [];
  const installed = look.units.flatMap(({ triggs }) => triggs);
  const steps = asMechTriggsPlan({ installed, view: look.view, by: 'init' });
  const isBanned = (trigg: string): boolean =>
    look.mechs.bans.some(({ source }) => source === trigg);
  const ofSteps = steps.flatMap((step): MechTriggNotInstalled[] => {
    if (step.word === 'add') {
      const { trigg, role, skill, invoke } = step.declared;
      return [{ trigg, role, runs: skill ?? invoke, word: 'add' }];
    }

    // its call is read from the file at each wake, so an edit of that alone needs no init (F276)
    if (step.word === 'rewrite') {
      const { trigg, role, skill } = step.installed;
      return step.anew.includes('filter')
        ? [{ trigg, role, runs: skill, word: 'edited' }]
        : [];
    }
    if (step.word !== 'go' || step.sight.word === 'uncarried') return [];
    const { trigg, role, skill } = step.installed;
    const word = isBanned(trigg) ? 'banned' : 'goes';
    return [{ trigg, role, runs: skill, word }];
  });
  const ofNoNode = getAllOfNoNode(look).filter(
    ({ trigg, runs }) =>
      !ofSteps.some((one) => one.trigg === trigg && one.runs === runs),
  );
  return [...ofSteps, ...ofNoNode];
};

/** a wake starts with node, on the path that its unit was given. each that has none there, where we have one */
const getAllOfNoNode = (
  look: Pick<MechNoticeLook, 'path' | 'units'>,
): MechTriggNotInstalled[] => {
  if (!isProgramOnPath({ program: 'node', path: look.path })) return [];
  return look.units
    .filter(({ path }) => !isProgramOnPath({ program: 'node', path }))
    .flatMap(({ triggs }) => triggs)
    .flatMap(({ trigg, role, skill }): MechTriggNotInstalled[] => [
      { trigg, role, runs: skill, word: 'no-node' },
    ]);
};

const asCure = (
  input: {
    word: Exclude<MechTriggNotInstalled['word'], 'goes'>;
    trigg: string;
    counts: { adds: number; goes: number };
  },
  look: MechNoticeLook,
): string[] => {
  const { word, trigg, counts } = input;
  if (word === 'no-node')
    return [
      'its unit was given a PATH with no node on it now, so no wake of it can start',
      'solve = run rhx init',
    ];
  if (word === 'banned') {
    const reason = look.mechs.bans.find((ban) => ban.source === trigg)?.reason;
    return [
      `.agent/budget.mech.yml forbids it, since ${reason ?? 'its author says so'}. it is still installed`,
      'solve = run rhx init',
    ];
  }
  if (counts.goes > 0)
    return [
      `it is not installed as it is declared here. an init would install ${counts.adds}, and take ${counts.goes} away that this checkout declares no more`,
      'if this checkout is as it is to stay, run rhx init. if it is on its way through, as an older commit is, leave it',
    ];
  if (word === 'edited')
    return [
      trigg.startsWith('sock://')
        ? "its filter isn't the one installed here"
        : "it isn't as it was installed here",
      'if this is how it is to stay, run rhx init',
    ];
  return ['it is declared, and not installed', 'solve = run rhx init'];
};
