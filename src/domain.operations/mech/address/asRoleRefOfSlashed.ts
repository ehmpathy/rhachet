import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';

/**
 * .what = `<repo>/<role>` → that role; null for a text of any other form
 * .why = the gate's `--role` and the dispatcher's lines both name a role so
 */
export const asRoleRefOfSlashed = (input: {
  slashed: string;
}): RoleLinkRef | null => {
  const [, repo, role] = /^([^/\s]+)\/([^/\s]+)$/.exec(input.slashed) ?? [];
  return repo && role ? { repo, role } : null;
};
