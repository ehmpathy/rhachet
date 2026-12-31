import { MalfunctionError } from 'helpful-errors';
import type { IsoTimeStamp } from 'iso-time';

import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import { getAllMechSlicesCompiled } from '@src/domain.operations/mech/budget/getAllMechSlicesCompiled';
import { getAllMechTreesFound } from '@src/domain.operations/mech/invocation/getAllMechTreesFound';
import { isMechTreeGone } from '@src/domain.operations/mech/invocation/isMechTreeGone';

import {
  type ContextMechKeeper,
  genContextMechKeeper,
} from './genContextMechKeeper';
import { setMechKeeperBoxOpen } from './setMechKeeperBoxOpen';
import { setMechKeeperStrikes } from './setMechKeeperStrikes';

/**
 * .what = what became of the boxes that a quarantine reaches, as it was set or lifted
 */
export interface MechKeeperBoxesOfReach {
  /** each that was shut, or opened, by this */
  changed: { tree: string; skill: string; slice: string }[];

  /** what systemd did not do, in words */
  faults: string[];
}

/**
 * .what = have each keeper's box that a quarantine reaches be as the markers of now say: shut, or open again
 * .why = a quarantined keeper may keep naught up, and one that is lifted may again. one quarantine by hand
 *   may reach many: of a trigg alone, or of the whole box, in every worktree
 *
 * .note = its marker is there, or gone, by then. each box is judged by what is read under its own lock, so
 *   one too many asked for does no harm
 * .note = never asked for by whoever has a skill's lock: a box is taken first, then its skill
 */
export const setMechKeeperBoxesOfReach = async (input: {
  reach: MechQuarantineReach;
  act: 'set' | 'lifted';
  now: IsoTimeStamp;
}): Promise<MechKeeperBoxesOfReach> => {
  const { reach, act, now } = input;
  const asked = getAllMechTreesFound()
    .filter(
      ({ tree, boxes }) =>
        boxes.length > 0 &&
        (reach.tree === null || reach.tree === tree) &&
        !isMechTreeGone({ tree }),
    )
    .flatMap(({ tree, boxes }) => {
      const context = genContextMechKeeper({ gitroot: tree });
      if (!context) return [];
      return getAllMechSlicesCompiled({ gitroot: tree })
        .boxes.filter(
          ({ skill, slice }) =>
            boxes.includes(slice) &&
            (reach.skill === null || reach.skill === skill),
        )
        .flatMap(({ skill, slice }) => [{ tree, skill, slice, context }]);
    });
  const outcomes = await Promise.all(
    Array.from(asked, async ({ context, ...box }) => ({
      box,
      ...(await setOneBox({ skill: box.skill, act, now }, context)),
    })),
  );
  return {
    changed: outcomes.flatMap((one) =>
      one.outcome === 'changed' ? [one.box] : [],
    ),
    faults: outcomes.flatMap((one) => one.faults),
  };
};

const setOneBox = async (
  input: { skill: string; act: 'set' | 'lifted'; now: IsoTimeStamp },
  context: ContextMechKeeper,
): Promise<{ outcome: 'changed' | 'as-it-was'; faults: string[] }> => {
  const { skill, act, now } = input;
  try {
    if (act === 'lifted') {
      const opened = await setMechKeeperBoxOpen({ skill }, context);
      return {
        outcome: opened?.box === 'opened' ? 'changed' : 'as-it-was',
        faults: [],
      };
    }
    const settled = await setMechKeeperStrikes({ skill, now }, context);
    return {
      outcome: settled?.box === 'shut' ? 'changed' : 'as-it-was',
      faults: settled?.faults ?? [],
    };
  } catch (error) {
    // the quarantine is set, or lifted, all the same. the next invocation of that keeper sees to its box
    if (!(error instanceof MalfunctionError)) throw error;
    return {
      outcome: 'as-it-was',
      faults: [
        `the box of ${skill} was not ${act === 'set' ? 'shut' : 'opened'}, since ${error.message.split('\n')[0]}`,
      ],
    };
  }
};
