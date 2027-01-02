/**
 * .what = the edit distance between two names, row by row
 * .why = a distance threshold parts a typo (`boot.yaml` for `boot.yml`) from an unrelated
 *        neighbor
 *
 * .note = levenshtein, where two neighbor letters swapped are one edit too: `tmie` for `time` is one
 *   slip of the hand. the inputs are NAMES, so the quadratic term is bounded by one path segment.
 */
export const calcEditDistance = (input: {
  from: string;
  into: string;
}): number => {
  const { from, into } = input;

  // .note = DELIBERATE MUTATION: the two prior lines are reassigned per letter, and each next one grows by `push`
  //   1. each cell depends on the one before it AND on the two prior lines, so the sequence
  //      is what the loop computes; there is no fixed sequence to reduce over
  //   2. each is scoped to this body and escapes only as the returned number
  let rowBefore: number[] = [];
  let rowPrior = Array.from({ length: into.length + 1 }, (_, index) => index);

  for (let i = 0; i < from.length; i += 1) {
    const rowNext = [i + 1];
    for (let j = 0; j < into.length; j += 1) {
      const isSwap =
        i > 0 && j > 0 && from[i] === into[j - 1] && from[i - 1] === into[j];
      rowNext.push(
        Math.min(
          rowPrior[j + 1]! + 1, // a deletion
          rowNext[j]! + 1, // an insertion
          rowPrior[j]! + (from[i] === into[j] ? 0 : 1), // a substitution
          isSwap ? rowBefore[j - 1]! + 1 : Infinity, // two neighbors swapped
        ),
      );
    }
    rowBefore = rowPrior;
    rowPrior = rowNext;
  }

  return rowPrior[into.length]!;
};
