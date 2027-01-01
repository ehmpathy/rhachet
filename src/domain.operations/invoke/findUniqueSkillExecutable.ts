import { ConstraintError } from 'helpful-errors';

import type { RoleSkillFound } from '@src/domain.objects/RoleSkill';
import { getAllRoleModNotsOfSkill } from '@src/domain.operations/mods/getAllRoleModNotsOfSkill';

import { RUN_LACK_OPENERS } from './constants';
import { discoverSkillExecutables } from './discoverSkillExecutables';

/**
 * .what = finds exactly one skill executable by slug, with optional repo/role filters
 * .why = ensures unambiguous skill resolution before execution
 *
 * .note = `askedBy`: a hook's words on a skill it lacks reach a clone that the lack may have locked out, and to link a
 *   role is denied there. so a hook gets no tip to: the dispatcher tells the cures that do run
 */
export const findUniqueSkillExecutable = (input: {
  slugRepo?: string;
  slugRole?: string;
  slugSkill: string;
  askedBy: 'caller' | 'hook';
}): RoleSkillFound => {
  // what was asked for is told where it fails; who asked is ours to know
  const { askedBy, ...asked } = input;

  // discover skills with filters
  const matches = discoverSkillExecutables({
    repoPath: null,
    slugRepo: input.slugRepo,
    slugRole: input.slugRole,
    slugSkill: input.slugSkill,
  });

  // a skill a mod `not`ed is gone from the view by design; name the mod as the cause
  if (matches.length === 0) {
    const nots = getAllRoleModNotsOfSkill({
      cwd: process.cwd(),
      slugSkill: input.slugSkill,
      slugRole: input.slugRole ?? null,
    }).filter((not) => !input.slugRepo || not.target.repo === input.slugRepo);
    if (nots.length > 0)
      ConstraintError.throw(
        `${RUN_LACK_OPENERS.skill.none(input.slugSkill)} — a mod in this repo nots it\n\n${nots
          .map(
            (not) =>
              `  - ${not.modSpecPath} nots ${not.path} (of ${not.target.repo}/${not.target.role})`,
          )
          .join(
            '\n',
          )}\n\nfix: drop the path from the mod's \`not:\` to run the published skill, or ship a skill of that path in the mod dir to shadow it`,
        { input: asked, nots },
      );
  }

  // handle no matches
  if (matches.length === 0) {
    const filters = [
      input.slugRepo ? `--repo ${input.slugRepo}` : null,
      input.slugRole ? `--role ${input.slugRole}` : null,
    ]
      .filter(Boolean)
      .join(' ');

    const hint = filters
      ? `${RUN_LACK_OPENERS.skill.none(input.slugSkill)} with ${filters}`
      : `${RUN_LACK_OPENERS.skill.none(input.slugSkill)} in any linked role`;

    // discover all available skills to show suggestions
    const allSkills = discoverSkillExecutables({
      repoPath: null,
      slugRepo: input.slugRepo,
      slugRole: input.slugRole,
    });
    const suggestions =
      allSkills.length > 0
        ? `\n\navailable skills:\n${allSkills
            .slice(0, 5)
            .map((s) => `  - ${s.slug} (repo=${s.repo} role=${s.role})`)
            .join(
              '\n',
            )}${allSkills.length > 5 ? `\n  ... and ${allSkills.length - 5} more` : ''}`
        : '';

    const tip =
      askedBy === 'hook'
        ? ''
        : `\n\ntip: did you \`npx rhachet roles link\` the --role this skill comes from?`;

    ConstraintError.throw(`${hint}${suggestions}${tip}`, {
      input: asked,
    });
  }

  // handle multiple matches
  if (matches.length > 1) {
    const matchList = matches
      .map((m) => `  - repo=${m.repo} role=${m.role}`)
      .join('\n');

    ConstraintError.throw(
      `${RUN_LACK_OPENERS.skill.many(input.slugSkill)}:\n${matchList}\n\nuse --repo and/or --role to disambiguate`,
      { input: asked, matches },
    );
  }

  // return unique match
  return matches[0]!;
};
