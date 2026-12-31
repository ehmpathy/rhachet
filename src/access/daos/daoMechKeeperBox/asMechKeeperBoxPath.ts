import { UnexpectedCodePathError } from 'helpful-errors';

import { MECH_CACHE_DIR } from '@src/domain.objects/mech/MECH_CACHE_DIR';
import { asPathSegmentOfUri } from '@src/infra/filesystem/asPathSegmentOfUri';

import { join } from 'node:path';

const ADDRESS = /^skill:\/\/repo=([^/]+)\/role=([^/]+)\/skill=([^/]+)$/;

/**
 * .what = where the line of one keeper's box is
 * .why = the gate looks for that path too, in rust, so there is one hand here that writes it
 */
export const asMechKeeperBoxPath = (input: {
  tree: string;
  skill: string;
}): string => {
  const [, repo, role, skill] = ADDRESS.exec(input.skill) ?? [];
  if (!repo || !role || !skill)
    throw new UnexpectedCodePathError('a box is of a skill by its address', {
      skill: input.skill,
    });
  return join(
    input.tree,
    MECH_CACHE_DIR,
    'boxes',
    asPathSegmentOfUri({ uri: `${repo}.${role}.${skill}` }),
  );
};
