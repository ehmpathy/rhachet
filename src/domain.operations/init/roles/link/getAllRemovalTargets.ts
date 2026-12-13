import { ConstraintError } from 'helpful-errors';

import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleSpecifier } from '@src/domain.objects/RoleSpecifier';
import { parseRoleSpecifier } from '@src/domain.operations/roles/parseRoleSpecifier';

/**
 * .what = the concrete { repo, role } unlink target of each `-role` remove specifier
 * .why = removal reads the linked set (not manifests), so it needs its own
 *        lookup + ambiguity guard, the peer of getRoleFromManifests for adds
 *
 * .note = the linked set is injected (linkedRoles) → pure + unit-testable
 * .note = an unqualified slug present under 2+ linked repos is ambiguous → reject
 * .note = a `.this` role is never an unlink target: its dir is the repo's own source.
 *   `rhx init -<slug>` drops it from the repo actor record instead, so it stops to boot
 *   by default and stays enrollable by name (F8)
 * .note = a slug absent from the linked set is a silent no-op (idempotent);
 *   it is simply omitted from the returned targets
 */
export const getAllRemovalTargets = (input: {
  removes: RoleSpecifier[];
  linkedRoles: RoleLinkRef[];
}): { repo: string; role: string }[] =>
  input.removes.flatMap((specifier) =>
    getRemovalTargetsForSpecifier({
      specifier,
      linkedRoles: input.linkedRoles,
    }),
  );

/**
 * .what = the 0-or-1 unlink target one remove specifier names
 */
const getRemovalTargetsForSpecifier = (input: {
  specifier: RoleSpecifier;
  linkedRoles: RoleLinkRef[];
}): { repo: string; role: string }[] => {
  const parsed = parseRoleSpecifier({ specifier: input.specifier });

  // a qualified `.this` role is the record's to drop, never a link to remove
  if (parsed.repo === '.this') return [];

  // qualified specifier: match the exact repo + role in the linked set; absent → no-op
  if (parsed.repo) {
    const found = input.linkedRoles.find(
      (linked) => linked.repo === parsed.repo && linked.role === parsed.role,
    );
    return found ? [{ repo: found.repo, role: found.role }] : [];
  }

  // unqualified specifier: match by role slug across linked package repos.
  //   `linkedRoles` holds package links alone, so a `.this` slug finds none and
  //   falls through to the no-op; a package slug a `.this` role shadows still unlinks
  const candidates = input.linkedRoles.filter(
    (linked) => linked.role === parsed.role,
  );

  // ambiguous — same slug linked under multiple repos
  if (candidates.length > 1)
    throw new ConstraintError(
      `role "${parsed.role}" is ambiguous — linked under multiple repos`,
      {
        specifier: input.specifier,
        foundIn: candidates.map((c) => c.repo),
        hint: `qualify the removal: ${candidates
          .map((c) => `-${c.repo}/${parsed.role}`)
          .join(' or ')}`,
      },
    );

  // one linked match → its target; none → silent no-op (idempotent)
  return candidates.map((linked) => ({ repo: linked.repo, role: linked.role }));
};
