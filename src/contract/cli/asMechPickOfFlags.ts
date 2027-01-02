import { ConstraintError } from 'helpful-errors';

import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import { discoverSkillExecutables } from '@src/domain.operations/invoke/discoverSkillExecutables';
import { asSkillAddress } from '@src/domain.operations/mech/address/asSkillAddress';
import { asSkillOfAddress } from '@src/domain.operations/mech/address/asSkillOfAddress';
import { asTriggOfAddress } from '@src/domain.operations/mech/address/asTriggOfAddress';

import { asCloneSerialOfFlag } from './asCloneSerialOfFlag';

/**
 * .what = `--skill`, `--trigg`, and `--clone` → whom they pick; one left out is null, for each
 * .why = every verb picks by the same words, so one that a report prints fits any other (`[i002]`)
 *
 * .note = a word that names no one is refused, never read as a pick of none
 */
export const asMechPickOfFlags = (
  input: { skill?: string; trigg?: string; clone?: string },
  context: { gitroot: string },
): Omit<MechQuarantineReach, 'tree'> => {
  const { gitroot } = context;
  const asRefusal = (flag: string, value: string, lack: string): never => {
    throw new ConstraintError(lack, {
      flag,
      value,
      hint: `mend ${flag}, or leave it out for each`,
    });
  };

  const skill = ((): string | null => {
    if (input.skill === undefined) return null;
    const { mech, lack } = asSkillOfAddress({
      address: input.skill,
      skills: discoverSkillExecutables({ repoPath: gitroot }),
    });
    if (lack !== null) return asRefusal('--skill', input.skill, lack);
    return mech.kind === 'skill' ? asSkillAddress(mech) : input.skill;
  })();

  const trigg = ((): string | null => {
    if (input.trigg === undefined) return null;
    const read = asTriggOfAddress({ address: input.trigg });
    return read.lack === null
      ? read.trigg.address
      : asRefusal('--trigg', input.trigg, read.lack);
  })();

  const clone = asCloneSerialOfFlag(
    { flag: '--clone', raw: input.clone },
    context,
  );
  return { skill, trigg, clone };
};
