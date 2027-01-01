import type { MechUnit } from '@src/domain.objects/mech/MechUnit';
import { asMechUnitFieldOfText } from '@src/domain.operations/mech/tree/asMechUnitFieldOfText';
import { getAllSystemdUnits } from '@src/infra/systemd/getAllSystemdUnits';

import { asMechTriggsOfUnitText } from './asMechTriggsOfUnitText';

/**
 * .what = a cron's or a sock's unit, as its file is on this box
 */
export interface MechUnitInstalled extends MechUnit {
  /** the file that wakes it: a timer, or a socket */
  file: string;

  /** the `PATH` that a wake of it has */
  path: string;

  /** `unlinked`: it is up till a logout, and no login starts it again */
  links: 'linked' | 'unlinked';
}

/**
 * .what = each cron and sock of a worktree that is installed, by the units themselves
 * .why = what is on the box is what wakes. so it is read there, and never from a list of ours beside it
 *
 * .note = with no call to systemd: a stop asks at every turn
 * .note = in order of what wakes each, then of its first skill. a file's name is random, and a person who reads
 *   the list twice, or on two boxes, is to read one order
 */
export const getAllMechUnitsInstalled = (input: {
  tree8: string;
}): MechUnitInstalled[] =>
  getAllSystemdUnits({ prefix: `rhachet-${input.tree8}-` })
    .flatMap(({ name, text, links }): MechUnitInstalled[] => {
      const triggs = asMechTriggsOfUnitText({ text });
      const path = asMechUnitFieldOfText({ field: 'Path', text });
      const [first] = triggs;
      if (!first || path === null) return [];
      return [
        {
          kind: first.kind,
          trigg: first.trigg,
          triggs,
          file: name,
          path,
          links: links === 'linked' ? 'linked' : 'unlinked',
        },
      ];
    })
    .sort((a, b) => (asOrderKey(a) < asOrderKey(b) ? -1 : 1));

/** an address has no space in it, so the two never run into one another */
const asOrderKey = (unit: MechUnitInstalled): string =>
  `${unit.trigg} ${unit.triggs[0]?.skill ?? ''}`;
