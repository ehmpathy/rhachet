import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { asRoleFocusParts } from '@src/domain.operations/roles/focus/asRoleFocusParts';
import { parseRoleSpecifier } from '@src/domain.operations/roles/parseRoleSpecifier';

/**
 * .what = role tokens as an actor lists them, `surfschool/surfer::waves` → the roles they name
 * .why = who carries a role is asked by its repo and its slug, and a token may lack the one and have a focus
 *
 * .note = one written with no repo is the one of that slug among `refs`; with none there, or two, it has no
 *   address, and is left out
 */
export const asRoleRefsOfTokens = (input: {
  tokens: string[];
  refs: RoleLinkRef[];
}): RoleLinkRef[] =>
  input.tokens.flatMap((token): RoleLinkRef[] => {
    const { repo, role } = parseRoleSpecifier({
      specifier: asRoleFocusParts({ token }).role,
    });
    if (repo !== null) return [{ repo, role }];
    const [found, ...others] = input.refs.filter((ref) => ref.role === role);
    return found && others.length === 0 ? [found] : [];
  });
