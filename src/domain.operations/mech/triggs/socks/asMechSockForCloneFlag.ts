import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { asCloneAddressWhole } from '@src/domain.operations/clone/asCloneAddressWhole';

/**
 * .what = the `--for-clone` flag of a command that a human is told to run, for the clone an event is for
 * .why = a human reads the slug, or the short serial; but a clone that is gone can't be found by either,
 *   and its events outlive it, so that one is named whole to be taken (see `asCloneSerialOfFlag`)
 */
export const asMechSockForCloneFlag = (input: {
  /** the whole serial of the clone that the event is for; null for the worktree's own */
  clone: string | null;

  /** that clone, as it was found here; null where it is gone */
  found: Pick<CloneOndisk, 'slug'> | null;
}): string[] => {
  const { clone, found } = input;
  if (clone === null) return [];
  const address = found
    ? asCloneAddressHuman({ slug: found.slug, serial: clone })
    : asCloneAddressWhole({ serial: clone });
  return [`--for-clone ${address}`];
};
