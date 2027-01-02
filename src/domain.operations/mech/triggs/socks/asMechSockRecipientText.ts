import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';

/**
 * .what = whom an event is for, as a person reads it
 * .why = a report, a refusal, and a notice each name a recipient in the same words
 *
 * .note = a named clone is read by its slug, and one with none by its short serial
 */
export const asMechSockRecipientText = (input: {
  clone: { serial: string; slug: string | null } | null;
}): string =>
  input.clone === null
    ? 'for the tree'
    : `for ${asCloneAddressHuman(input.clone)}`;
