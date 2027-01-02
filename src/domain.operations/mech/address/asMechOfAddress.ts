/**
 * .what = what an address of a skill, or of a hook's plain command, names
 *
 * .note = a plain command is known by the one file of its role that it runs, or else by a hash of it
 */
export type MechAddressed =
  | { kind: 'skill'; repo: string; role: string; skill: string }
  | { kind: 'shell'; repo: string; role: string; file: string }
  | { kind: 'shell'; repo: string; role: string; call: string };

const SKILL = /^skill:\/\/repo=([^/]+)\/role=([^/]+)\/skill=([^/]+)$/;
const SHELL_FILE = /^shell:\/\/repo=([^/]+)\/role=([^/]+)\/file=([^/].*)$/;
const SHELL_CALL = /^shell:\/\/repo=([^/]+)\/role=([^/]+)\/call=([0-9a-f]{8})$/;

/**
 * .what = the parts of a skill's address, or of a plain command's; null where it is neither
 * .why = the way back from asSkillAddress and asShellAddressOfHook, by its letters alone
 *
 * .note = it never asks whether what it names is there: a quarantine may outlive its skill's file
 */
export const asMechOfAddress = (input: {
  address: string;
}): MechAddressed | null => {
  const [, repoOfSkill, roleOfSkill, skill] = SKILL.exec(input.address) ?? [];
  if (repoOfSkill && roleOfSkill && skill)
    return { kind: 'skill', repo: repoOfSkill, role: roleOfSkill, skill };

  const [, repoOfFile, roleOfFile, file] = SHELL_FILE.exec(input.address) ?? [];
  if (repoOfFile && roleOfFile && file)
    return { kind: 'shell', repo: repoOfFile, role: roleOfFile, file };

  const [, repoOfCall, roleOfCall, call] = SHELL_CALL.exec(input.address) ?? [];
  if (repoOfCall && roleOfCall && call)
    return { kind: 'shell', repo: repoOfCall, role: roleOfCall, call };
  return null;
};
