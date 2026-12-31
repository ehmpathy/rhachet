import { asSkillAddress } from '@src/domain.operations/mech/address/asSkillAddress';
import type { MechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';

/**
 * .what = a skill that may keep a process up, and why
 */
export interface MechKeeperFound {
  skill: string;
  reason: string;
}

/**
 * .what = each keeper that the roles here declare, by its address
 * .why = `cost` and `statistics` mark the same ones, by the same reason
 */
export const getAllMechKeepersOfRoles = (
  input: Pick<MechsOfRepo, 'roles'>,
): MechKeeperFound[] =>
  input.roles.flatMap(({ mechs: { skills, commands } }) => [
    ...skills.flatMap((one) =>
      one.keeper
        ? [
            {
              skill: asSkillAddress({
                repo: one.repo,
                role: one.role,
                skill: one.slug,
              }),
              reason: one.keeper.reason,
            },
          ]
        : [],
    ),
    ...commands.flatMap((one) =>
      one.keeper ? [{ skill: one.address, reason: one.keeper.reason }] : [],
    ),
  ]);
