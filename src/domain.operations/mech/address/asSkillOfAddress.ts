import type { RoleSkillFound } from '@src/domain.objects/RoleSkill';
import { getAllNamesWithinEditDistance } from '@src/utils/getAllNamesWithinEditDistance';

import { asMechOfAddress, type MechAddressed } from './asMechOfAddress';
import { asSkillAddress } from './asSkillAddress';

/**
 * .what = what a person typed for a skill → the one it is, or why it can't be told
 * .why = a flag takes the bare name where one role alone has it (`[i002]`), so no one types a uri by
 *   hand for the common case
 *
 * .note = a whole address is taken by its letters, its skill found or not: a quarantine may outlive
 *   its skill's file, and has to be lifted all the same
 */
export const asSkillOfAddress = (input: {
  address: string;
  skills: RoleSkillFound[];
}): { mech: MechAddressed; lack: null } | { mech: null; lack: string } => {
  const { address } = input;
  const asLack = (lack: string) => ({ mech: null, lack }) as const;

  // a whole address
  const mech = asMechOfAddress({ address });
  if (mech) return { mech, lack: null };
  if (address.includes('://'))
    return asLack(
      `'${address}' is no skill's address. one is '${asSkillAddress({ repo: '<repo>', role: '<role>', skill: '<skill>' })}'`,
    );

  // a bare name, which one role has
  const [found, ...others] = input.skills.filter((one) => one.slug === address);
  if (found && others.length === 0)
    return {
      mech: {
        kind: 'skill',
        repo: found.repo,
        role: found.role,
        skill: found.slug,
      },
      lack: null,
    };
  if (found)
    return asLack(
      `more than one role has a skill '${address}'. name one by its address: ${Array.from(
        [found, ...others],
        (one) =>
          asSkillAddress({ repo: one.repo, role: one.role, skill: one.slug }),
      ).join(', ')}`,
    );

  // one that no role has
  const near = getAllNamesWithinEditDistance({
    names: [...new Set(input.skills.flatMap((one) => [one.slug]))],
    nameTyped: address,
  }).slice(0, 3);
  return asLack(
    near.length > 0
      ? `no role here has a skill '${address}'. did you mean ${near.join(', ')}?`
      : `no role here has a skill '${address}'. \`rhx list\` shows each one`,
  );
};
