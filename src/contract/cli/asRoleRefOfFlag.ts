import { ConstraintError } from 'helpful-errors';

import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { asRoleRefOfSlashed } from '@src/domain.operations/mech/address/asRoleRefOfSlashed';
import { getAllRoleRefsWithDir } from '@src/domain.operations/mech/manifest/getAllRoleRefsWithDir';
import { getAllNamesWithinEditDistance } from '@src/utils/getAllNamesWithinEditDistance';

/**
 * .what = `--role mechanic`, or `--role ehmpathy/mechanic` → that role; null where it was left out
 * .why = a role is typed by its bare name, and two repos may each have one of that name
 *
 * .note = `scope: 'tree'` takes a role that is linked here, and refuses any other. `scope: 'grove'` is the whole
 *   box, so it takes a whole `<repo>/<role>` with no look: a peer worktree may have it, though this one has not
 */
export const asRoleRefOfFlag = (
  input: { raw: string | undefined; scope: 'tree' | 'grove' },
  context: { gitroot: string },
): RoleLinkRef | null => {
  const { raw, scope } = input;
  if (raw === undefined) return null;
  const whole = asRoleRefOfSlashed({ slashed: raw });
  if (whole && scope === 'grove') return whole;
  const refs = getAllRoleRefsWithDir(context);
  const fits = refs.filter((ref) =>
    whole
      ? ref.repo === whole.repo && ref.role === whole.role
      : ref.role === raw,
  );
  const [first] = fits;
  if (first && fits.length === 1) return first;
  const names = fits.flatMap((ref) => [`${ref.repo}/${ref.role}`]);
  if (first)
    throw new ConstraintError(
      `${fits.length} repos here have a role named "${raw}"`,
      {
        role: raw,
        roles: names,
        hint: `say which: --role ${names[0]}`,
      },
    );
  throw new ConstraintError(`no role here is named "${raw}"`, {
    role: raw,
    near: getAllNamesWithinEditDistance({
      names: refs.flatMap((ref) => [
        whole ? `${ref.repo}/${ref.role}` : ref.role,
      ]),
      nameTyped: raw,
    }).slice(0, 3),
    hint: '`rhx list` shows each role that is linked here',
  });
};
