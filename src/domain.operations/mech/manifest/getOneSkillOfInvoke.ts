import type { RoleSkillFound } from '@src/domain.objects/RoleSkill';
import {
  asCallOfInvoke,
  type SkillCall,
} from '@src/domain.operations/invoke/asCallOfInvoke';
import { getAllNamesWithinEditDistance } from '@src/utils/getAllNamesWithinEditDistance';

/**
 * .what = the one skill that a trigg's call leads to, as `rhx` itself would find it, or why there is none
 * .why = whose budget binds, and whose keeper an entry is of, both hang on it. a call that `rhx` would
 *   refuse is a trigg that never runs
 *
 * .note = with no `--repo` and no `--role` it is looked for in each role, never in the entry's own first
 */
export const getOneSkillOfInvoke = (input: {
  invoke: string;
  skills: RoleSkillFound[];
}):
  | { skill: RoleSkillFound; call: SkillCall; lack: null }
  | { skill: null; call: SkillCall | null; lack: string } => {
  const read = asCallOfInvoke({ invoke: input.invoke });
  if (read.lack !== null) return { skill: null, call: null, lack: read.lack };
  const { call } = read;
  const within = input.skills.filter(
    (one) =>
      (call.repo === null || one.repo === call.repo) &&
      (call.role === null || one.role === call.role),
  );
  const [found, ...others] = within.filter((one) => one.slug === call.skill);
  if (found && others.length === 0) return { skill: found, call, lack: null };

  // more than one
  const asFlags = (one: RoleSkillFound) =>
    `\`--repo ${one.repo} --role ${one.role}\``;
  if (found)
    return {
      skill: null,
      call,
      lack: `more than one role has a skill '${call.skill}'. say which: ${Array.from([found, ...others], asFlags).join(' or ')}`,
    };

  // none
  const [near] = getAllNamesWithinEditDistance({
    names: [...new Set(within.flatMap((one) => [one.slug]))],
    nameTyped: call.skill,
  });
  const where = [
    ...(call.repo === null ? [] : [`--repo ${call.repo}`]),
    ...(call.role === null ? [] : [`--role ${call.role}`]),
  ].join(' ');
  return {
    skill: null,
    call,
    lack: `no role here has a skill '${call.skill}'${where ? `, by \`${where}\`` : ''}. ${near ? `did you mean '${near}'?` : '`rhx list` shows each one'}`,
  };
};
