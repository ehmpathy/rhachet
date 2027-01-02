/**
 * .what = a skill's one address
 * .why = each report, record, and refusal names a skill by the same letters (`[i002]`)
 */
export const asSkillAddress = (input: {
  repo: string;
  role: string;
  skill: string;
}): string =>
  `skill://repo=${input.repo}/role=${input.role}/skill=${input.skill}`;
