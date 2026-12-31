import type { RoleBootSpec } from '@src/domain.objects/RoleBootSpec';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';

import { getOneRoleBootSpecFromRef } from './getOneRoleBootSpecFromRef';

/**
 * .what = the boot spec of each linked role whose spec can be read, with its role; null where it declares none
 * .why = an init and an enroll ask a spec what it declares, and a role that broke its own must stop neither
 *        (`rule.forbid.blocks-on-enrollment`)
 *
 * .note = one that can't be read is hidden from no one: the render reads it again, leaves its role out of the
 *         boot, and names it with its fix (`setBrainDirBoot`)
 */
export const getAllRoleBootSpecsReadable = <TRef extends RoleLinkRef>(input: {
  refs: TRef[];
  repoPath: string;
}): { ref: TRef; config: RoleBootSpec | null }[] =>
  input.refs.flatMap((ref) => {
    try {
      return [
        {
          ref,
          config: getOneRoleBootSpecFromRef({ ref, repoPath: input.repoPath }),
        },
      ];
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      return [];
    }
  });
