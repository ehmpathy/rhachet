/**
 * .what = the address a MACHINE channel carries for one clone — `@:<slug>` when it was
 *   named, else `@:<full-serial>`
 * .why = `asCloneAddressHuman` abbreviates the serial for display and forbids its output
 *   on a machine channel (error metadata, json, an on-disk record). this is its lossless
 *   twin, so a hint or a stored `by` always resolves to exactly one clone
 */
export const asCloneAddressCanonical = (input: {
  slug: string | null;
  serial: string;
}): string => `@:${input.slug ?? input.serial}`;
