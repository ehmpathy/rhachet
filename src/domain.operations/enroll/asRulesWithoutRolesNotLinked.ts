import { getOneRoleNotLinkedOfHook } from './getOneRoleNotLinkedOfHook';

/**
 * .what = the rules with each rule of a role no link names cut away, and the roles and count cut
 * .why = the dispatch file of the repo actor lists the rules of roles this tree never linked; the
 *   spawn check refuses a clone that would load them, and the enroll is the one place to cure it
 *
 * .note = the rest come back in order; with no cut, the same list comes back as is
 */
export const asRulesWithoutRolesNotLinked = <
  TRule extends { author: string | null | undefined; command: string },
>(input: {
  rules: TRule[];
  rolesLinked: string[];
}): { rules: TRule[]; roles: string[]; count: number } => {
  // each rule, with the role it leaks for, or null where it stays
  const rulesJudged = input.rules.flatMap((rule) => [
    {
      rule,
      role: getOneRoleNotLinkedOfHook({
        author: rule.author ?? null,
        command: rule.command,
        rolesLinked: input.rolesLinked,
      }),
    },
  ]);
  const rolesCut = rulesJudged.flatMap((one) =>
    one.role === null ? [] : [one.role],
  );

  // no rule leaks for a role, so the list stays as it is
  if (rolesCut.length === 0) return { rules: input.rules, roles: [], count: 0 };

  return {
    rules: rulesJudged
      .filter((one) => one.role === null)
      .flatMap((one) => [one.rule]),
    roles: [...new Set(rolesCut)].sort(),
    count: rolesCut.length,
  };
};
