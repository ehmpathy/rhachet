import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';

/**
 * .what = whom an event is for, as a person reads it
 * .why = a report, a refusal, and a notice each name a recipient in the same words
 */
export const asMechSockRecipientText = (input: {
  clone: string | null;
}): string =>
  input.clone === null
    ? 'for the tree'
    : `for ${asCloneAddressHuman({ slug: null, serial: input.clone })}`;
