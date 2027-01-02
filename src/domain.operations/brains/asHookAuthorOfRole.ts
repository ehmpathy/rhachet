import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';

/**
 * .what = the author that each hook of a role has
 * .why = a hook is found, pruned, and narrowed by its author, so each writer has to spell it the same
 */
export const asHookAuthorOfRole = (ref: RoleLinkRef): string =>
  `repo=${ref.repo}/role=${ref.role}`;
