import { ConstraintError } from 'helpful-errors';

import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import { asCloneRef } from '@src/domain.operations/clone/asCloneRef';
import { getOneCloneByRef } from '@src/domain.operations/clone/getOneCloneByRef';
import { discoverSkillExecutables } from '@src/domain.operations/invoke/discoverSkillExecutables';
import { asSkillAddress } from '@src/domain.operations/mech/address/asSkillAddress';
import { asSkillOfAddress } from '@src/domain.operations/mech/address/asSkillOfAddress';
import { asTriggOfAddress } from '@src/domain.operations/mech/address/asTriggOfAddress';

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
  const asRefusal = (flag: string, lack: string): never => {
    throw new ConstraintError(lack, {
      flag,
      hint: `mend ${flag}, or leave it out for each`,
    });
  };

  const skill = ((): string | null => {
    if (input.skill === undefined) return null;
    const { mech, lack } = asSkillOfAddress({
      address: input.skill,
      skills: discoverSkillExecutables({ repoPath: gitroot }),
    });
    if (lack !== null) return asRefusal('--skill', lack);
    return mech.kind === 'skill' ? asSkillAddress(mech) : input.skill;
  })();

  const trigg = ((): string | null => {
    if (input.trigg === undefined) return null;
    const read = asTriggOfAddress({ address: input.trigg });
    return read.lack === null
      ? read.trigg.address
      : asRefusal('--trigg', read.lack);
  })();

  const clone = asCloneSerialOfFlag(
    { flag: '--clone', raw: input.clone },
    context,
  );
  return { skill, trigg, clone };
};

/**
 * .what = a flag that names one clone → its full serial; null where it was left out
 *
 * .note = a whole serial is taken by its letters: a quarantine, or an event, may outlive the clone it is of
 */
export const asCloneSerialOfFlag = (
  input: { flag: `--${string}`; raw: string | undefined },
  context: { gitroot: string },
): string | null => {
  const { flag, raw } = input;
  if (raw === undefined) return null;
  const ref = asCloneRef({ raw });
  if (ref.by === 'serial') return ref.serial;
  const found = getOneCloneByRef({ repoPath: context.gitroot, ref });
  if (found) return found.serial;
  throw new ConstraintError(
    `no clone here is '${raw}'. \`rhx clone list\` shows each one`,
    { flag, hint: `mend ${flag}, or leave it out` },
  );
};
