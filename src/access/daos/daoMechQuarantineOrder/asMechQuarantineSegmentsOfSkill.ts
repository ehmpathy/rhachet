import { ConstraintError } from 'helpful-errors';

import { asPathSegmentOfUri } from '@src/infra/filesystem/asPathSegmentOfUri';

const ADDRESS =
  /^(?:skill|shell):\/\/repo=([^/]+)\/role=([^/]+)\/(skill|file|call)=(.+)$/;

/**
 * .what = the part of a quarantine's path that is of the skill, dir by dir; `null` is every skill
 * .why = the hooks' manifest names a hook by the last of these, so the gate finds its quarantine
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
