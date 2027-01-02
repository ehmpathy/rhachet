/**
 * .what = a lookup that makes what it is asked for, the first time it is asked by that key
 * .why = whoever adds records up asks for a tally by its key, and never whether it is there yet
 *
 * .note = a key may have parts, as `{ skill, trigg }`. two are one key where their json is the same, so a
 *   caller writes its parts in one order
 */
export const genLookupMade = <K, T>(input: {
  make: (key: K) => T;
}): { get: (key: K) => T; all: () => T[] } => {
  const names: Record<string, number> = Object.create(null);
  const made: T[] = [];
  return {
    get: (key) => {
      const name = typeof key === 'string' ? key : JSON.stringify(key);
      const at = names[name];
      const found = at === undefined ? undefined : made[at];
      if (found !== undefined) return found;
      const one = input.make(key);
      names[name] = made.push(one) - 1;
      return one;
    },
    all: () => [...made],
  };
};
