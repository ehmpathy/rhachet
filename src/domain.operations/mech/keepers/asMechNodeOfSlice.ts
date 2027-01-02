import { join } from 'node:path';

/**
 * .what = a slice's name → its node, below this person's own root in the kernel's tree
 * .why = a box that the flat file has no more is known by its name alone, and systemd nests a slice by the
 *   dashes in it
 */
export const asMechNodeOfSlice = (input: { slice: string }): string => {
  const words = input.slice.replace(/\.slice$/, '').split('-');
  return join(
    ...Array.from(
      words,
      (_, at) => `${words.slice(0, at + 1).join('-')}.slice`,
    ),
  );
};
