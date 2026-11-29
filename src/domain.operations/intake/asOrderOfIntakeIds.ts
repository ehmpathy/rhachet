/**
 * .what = the order of two intake entries, by id: before, after, or the same
 * .why = an id sorts by time; ids are ascii crockford, so plain `<` order is the contract (never
 *   a locale order)
 *
 * .note = the one positional pair here is the shape `Array.sort` calls a comparator by
 */
export const asOrderOfIntakeIds = (
  a: { id: string },
  b: { id: string },
): number => {
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
};
