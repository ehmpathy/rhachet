/**
 * .what = a role, by the part of a mech's address that names it: `repo=ehmpathy/role=mechanic`
 * .why = a skill's address and a plain command's both have these very letters in them, so one role's
 *   budget fits either with no second lookup
 */
export const asRoleAddress = (input: { repo: string; role: string }): string =>
  `repo=${input.repo}/role=${input.role}`;
