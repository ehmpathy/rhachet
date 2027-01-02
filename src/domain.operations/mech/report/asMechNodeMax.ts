/**
 * .what = what was in use at one look at one kernel node, and that node's own count of its most
 */
export interface MechNodeLook {
  node: string;
  now: number | null;

  /** the most there ever was at once, since that node was made */
  max: number | null;
}

/**
 * .what = some looks at some nodes → the most within the span of them, and what it was never past
 * .why = a node's own max is since it was made, so it may be from before the span. where it rose within
 *   the span it is exact; where it did not, the most that was seen is all that is sure (F310)
 *
 * .note = each node by itself, by its name, and the highest of them: a reboot loses no peak from before
 *   it, and a new node is never read as a rise of the old one. so the order of the looks says naught
 */
export const asMechNodeMax = (input: {
  looks: MechNodeLook[];
}): { seen: number; neverPast: number | null } | null => {
  const names = [...new Set(input.looks.flatMap((look) => [look.node]))];
  const maxes = names.flatMap((node) => {
    const looks = input.looks.filter((look) => look.node === node);
    const nows = looks.flatMap(({ now }) => (now === null ? [] : [now]));
    const tops = looks.flatMap(({ max }) => (max === null ? [] : [max]));
    const top = asMost({ of: tops });
    if (top !== null && tops.some((one) => one < top))
      return [{ seen: top, neverPast: null }];
    const seen = asMost({ of: nows });
    if (seen === null) return [];
    return [{ seen, neverPast: top !== null && top > seen ? top : null }];
  });
  const seen = asMost({ of: maxes.flatMap((one) => [one.seen]) });
  if (seen === null) return null;
  const neverPast = asMost({
    of: maxes.flatMap((one) => (one.neverPast === null ? [] : [one.neverPast])),
  });
  return {
    seen,
    neverPast: neverPast !== null && neverPast > seen ? neverPast : null,
  };
};

/** a loop, since a busy box has more records than a call has room for arguments */
const asMost = (input: { of: number[] }): number | null =>
  input.of.reduce<number | null>(
    (most, one) => (most === null || one > most ? one : most),
    null,
  );
