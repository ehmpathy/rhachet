import type { RoleBootSpec } from '@src/domain.objects/RoleBootSpec';

/**
 * .what = the subjects of a focus that its role does not declare
 * .why = the render leaves such a role out of the boot, and the focus receipt says so. both read this one rule,
 *        so neither can claim a focus that the other refused
 *
 * .note = a role with no `boot.yml`, or one in simple mode, declares none
 */
export const asRoleSubjectsUndeclared = (input: {
  subjects: string[] | null;
  config: RoleBootSpec | null;
}): string[] => {
  const declared =
    input.config?.mode === 'subject' ? Object.keys(input.config.subjects) : [];
  return (input.subjects ?? []).filter(
    (subject) => !declared.includes(subject),
  );
};
