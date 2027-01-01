import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';

/**
 * .what = the `--for-clone` flag of a command that a human is told to run, for the clone an event is for
 * .why = a human reads the short address; but a clone that is gone can't be found by its short serial,
 *   and its events outlive it, so that one is named whole to be taken (see `asCloneSerialOfFlag`)
 */
export const asMechSockForCloneFlag = (input: {
  clone: string | null;
  isLive: boolean;
}): string[] => {
  const { clone, isLive } = input;
  if (clone === null) return [];
  const address = isLive
    ? asCloneAddressHuman({ slug: null, serial: clone })
    : `@:${clone}`;
  return [`--for-clone ${address}`];
};
