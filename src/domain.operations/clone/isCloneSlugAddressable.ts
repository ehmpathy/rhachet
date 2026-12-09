import { ConstraintError } from 'helpful-errors';

import { asCloneRef } from './asCloneRef';

/**
 * .what = whether a slug reads back as that slug when addressed as `@:<slug>`
 * .why = a clone is reached by the address its slug forms, so a slug no address reads back
 *   is no handle: `self` casts to the caller's own clone, a uuid-shaped slug reads as a
 *   serial, an unsafe slug (a path hop, a bad charset) is refused at the parse. the producer
 *   refuses to mint one, and the human address falls back to the short serial for one, so no
 *   readout prints a paste that reaches another clone
 *
 * .note = derived from the one parser, so a new reserved form there is reserved here too
 */
export const isCloneSlugAddressable = (input: { slug: string }): boolean => {
  // an empty slug forms the bare sigil, which names no clone
  if (input.slug.length === 0) return false;

  // the parse refuses a form it cannot read; any other fault is not ours to hide
  try {
    const ref = asCloneRef({ raw: `@:${input.slug}` });
    return ref.by === 'slug' && ref.slug === input.slug;
  } catch (error) {
    if (error instanceof ConstraintError) return false;
    throw error;
  }
};
