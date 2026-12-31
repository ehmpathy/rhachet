import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import { asPathSegmentOfUri } from '@src/infra/filesystem/asPathSegmentOfUri';

import { join } from 'node:path';
import {
  asMechQuarantineDir,
  type MechQuarantinePlace,
} from './asMechQuarantineDir';
import { asMechQuarantineSegmentsOfSkill } from './asMechQuarantineSegmentsOfSkill';

/**
 * .what = each file that a quarantine may have, by what it says
 *
 * .note = `snoozed.grove` is a worktree's own snooze of the grove's quarantine, so it is in the worktree
 */
export type MechQuarantineFile =
  | 'json'
  | 'strikes'
  | 'lifted'
  | 'refused'
  | 'snoozed'
  | 'snoozed.grove';

/**
 * .what = where one file of a quarantine is
 * .why = a marker binds by its path alone (`[i009]`), and the gate looks for that path, in rust. so there
 *   is one hand here that writes it, and one case list judges the two
 *
 * .note = `all` stands for what is left out. a skill, a role, or a repo by that very name is written `%61ll`
 */
export const asMechQuarantineOrderPath = (input: {
  place: MechQuarantinePlace;
  reach: Omit<MechQuarantineReach, 'tree'>;
  file: MechQuarantineFile;
}): string => {
  const { place, reach, file } = input;
  return join(
    asMechQuarantineDir({ place }),
    ...asMechQuarantineSegmentsOfSkill({ skill: reach.skill }),
    `trigg=${asSegmentOrAll({ one: reach.trigg })}`,
    `clone=${asSegmentOrAll({ one: reach.clone })}.${file}`,
  );
};

const asSegmentOrAll = (input: { one: string | null }): string =>
  input.one === null ? 'all' : asPathSegmentOfUri({ uri: input.one });
