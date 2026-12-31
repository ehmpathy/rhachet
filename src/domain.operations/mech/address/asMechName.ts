import { asMechOfAddress } from './asMechOfAddress';

/**
 * .what = the short name of a skill, or of a hook's plain command, by its address
 * .why = a message leads with a name a person knows, and has the whole address on a line of its own
 *
 * .note = a command with no file of its own has a hash alone, so that is its name
 */
export const asMechName = (input: { address: string }): string => {
  const mech = asMechOfAddress(input);
  if (!mech) return input.address;
  if (mech.kind === 'skill') return mech.skill;
  if ('file' in mech) return mech.file.split('/').at(-1) ?? mech.file;
  return `the command ${mech.call}`;
};
