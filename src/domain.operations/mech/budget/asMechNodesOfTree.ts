import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { asRoleAddress } from '@src/domain.operations/mech/address/asRoleAddress';
import { asFnv64Hex } from '@src/infra/hash/asFnv64Hex';

import { join } from 'node:path';

/**
 * .what = where a worktree's mechs run in the kernel's tree, from the user's own service down
 */
export interface MechNodes {
  /**
   * .what = the worktree's one node, which the repo's sum is on
   */
  tree: string;
  roles: { ref: RoleLinkRef; node: string }[];

  /**
   * .what = each keeper's box, by the name its engine is given as a parent
   */
  boxes: { address: string; slice: string }[];
}

/**
 * .what = a worktree, its roles, and the keepers of each → the node of each
 * .why = systemd can shut a slice, and an engine can name one as a parent, so a keeper's box is one, and
 *   so is each node above it. where no role has a keeper, each node is a plain dir of the kernel, which
 *   costs no call to systemd (F169)
 *
 * .note = systemd nests a slice by the dashes in its name, `rhachet-a-b.slice` in `rhachet-a.slice`, so a
 *   slug, which may have dashes of its own, is in there by a hash
 */
export const asMechNodesOfTree = (input: {
  tree: string;
  roles: { ref: RoleLinkRef; keepers: string[] }[];
}): MechNodes => {
  const { tree, roles } = input;
  const base = `rhachet-${tree}`;
  const isSliced = roles.some((one) => one.keepers.length > 0);
  const node = isSliced
    ? join('rhachet.slice', `${base}.slice`)
    : join('rhachet', tree);
  const sliceOf = (ref: RoleLinkRef): string =>
    `${base}-${asHash8({ text: asRoleAddress(ref) })}`;
  return {
    tree: node,
    roles: Array.from(roles, ({ ref, keepers }) => ({
      ref,
      node: join(
        node,
        keepers.length > 0
          ? `${sliceOf(ref)}.slice`
          : `${ref.repo}.${ref.role}`,
      ),
    })),
    boxes: roles.flatMap(({ ref, keepers }) =>
      Array.from(keepers, (address) => ({
        address,
        slice: `${sliceOf(ref)}-${asHash8({ text: address })}.slice`,
      })),
    ),
  };
};

const asHash8 = (input: { text: string }): string =>
  asFnv64Hex(input).slice(0, 8);
