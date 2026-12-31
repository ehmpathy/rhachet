import { ConstraintError } from 'helpful-errors';

import { MECH_CACHE_DIR } from '@src/domain.objects/mech/MECH_CACHE_DIR';
import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import { asPathSegmentOfUri } from '@src/infra/filesystem/asPathSegmentOfUri';
import { getHomeDir } from '@src/infra/getHomeDir';

import { join } from 'node:path';

/**
 * .what = the dir that one layout of quarantines is in
 *
 * .note = `unwritten` is where a marker waits that its worktree's disk would not take: in that worktree's
 *   runtime dir, which is in ram
 */
export type MechQuarantinePlace =
  | { kind: 'tree'; tree: string }
  | { kind: 'grove' }
  | { kind: 'unwritten'; runtime: string };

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

const ADDRESS =
  /^(?:skill|shell):\/\/repo=([^/]+)\/role=([^/]+)\/(skill|file|call)=(.+)$/;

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

/**
 * .what = the dir at the root of one such layout
 */
export const asMechQuarantineDir = (input: {
  place: MechQuarantinePlace;
}): string => {
  const { place } = input;
  if (place.kind === 'grove') return join(getHomeDir(), '.rhachet/quarantine');
  if (place.kind === 'unwritten') return join(place.runtime, 'unwritten');
  return join(place.tree, MECH_CACHE_DIR, 'quarantine');
};

/**
 * .what = the part of that path that is of the skill, dir by dir; `null` is every skill
 */
export const asMechQuarantineSegmentsOfSkill = (input: {
  skill: string | null;
}): string[] => {
  if (input.skill === null) return ['repo=all', 'role=all', 'skill=all'];
  const [, repo, role, kind, name] = ADDRESS.exec(input.skill) ?? [];
  if (!repo || !role || !name)
    throw new ConstraintError('a quarantine is of a skill by its address', {
      skill: input.skill,
      hint: 'skill://repo=<repo>/role=<role>/skill=<skill>',
    });

  // a call's hash is eight hex, which no path has a use to encode
  const own = kind === 'call' ? name : asPathSegmentOfUri({ uri: name });
  return [
    `repo=${asPathSegmentOfUri({ uri: repo })}`,
    `role=${asPathSegmentOfUri({ uri: role })}`,
    `${kind === 'skill' ? 'skill' : 'shell'}=${own}`,
  ];
};

const asSegmentOrAll = (input: { one: string | null }): string =>
  input.one === null ? 'all' : asPathSegmentOfUri({ uri: input.one });
