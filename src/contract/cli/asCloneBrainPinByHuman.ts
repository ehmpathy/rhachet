import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { asCloneRef } from '@src/domain.operations/clone/asCloneRef';

/**
 * .what = the human form of a pin's stored `by`: `human`, `@:<slug>`, or `@:<short-serial>`
 * .why = the stored `by` is a machine record with the full serial of a slugless author;
 *   a human channel shows the short serial, as every other clone address render does
 *
 * .note = `asCloneRef` owns which body is a serial and `asCloneAddressHuman` owns the cut,
 *   so this file only routes; a slug or `human` passes through unchanged
 */
export const asCloneBrainPinByHuman = (input: { by: string }): string => {
  // `human` and any other non-clone author carry no address to cut
  if (!input.by.startsWith('@:')) return input.by;

  // a slug is already the human address; only a serial is cut
  const ref = asCloneRef({ raw: input.by });
  if (ref.by === 'slug') return input.by;
  return asCloneAddressHuman({ slug: null, serial: ref.serial });
};
