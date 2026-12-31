import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import type { RoleHomeRepo } from '@src/domain.operations/role/getOneRoleHomeRepo';

/**
 * .what = where a word about a skill is written here: its role's own file, or a mod of it
 * .why = a package's file is made anew at each install, so a word written there would be lost
 */
export const asMechFileOfHome = (input: {
  skill: string;
  home: RoleHomeRepo;
}): string => {
  const mech = asMechOfAddress({ address: input.skill });
  if (!mech) return 'its mech.yml';
  return input.home.kind === 'here'
    ? `.agent/repo=${mech.repo}/role=${mech.role}/mech.yml`
    : `.agent/repo=.mods/role=${mech.role}/mech.yml`;
};
