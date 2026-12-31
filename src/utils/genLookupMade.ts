/**
 * .what = a lookup that makes what it is asked for, the first time it is asked by that name
 * .why = whoever adds records up asks for a tally by name, and never whether it is there yet
 */
export const genLookupMade = <T>(input: {
  make: (name: string) => T;
}): { get: (name: string) => T; all: () => T[] } => {
  const names: Record<string, number> = Object.create(null);
  const made: T[] = [];
  return {
    get: (name) => {
      const at = names[name];
      const found = at === undefined ? undefined : made[at];
      if (found !== undefined) return found;
      const one = input.make(name);
      names[name] = made.push(one) - 1;
      return one;
    },
    all: () => [...made],
  };
};
