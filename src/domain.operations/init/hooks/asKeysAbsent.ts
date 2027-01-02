/**
 * .what = the keys of `before` that `after` lacks
 * .why = names what a replaced object dropped; an own-key check, so a key named like an
 *        `Object.prototype` member is judged by the object and never by its prototype chain
 */
export const asKeysAbsent = (input: {
  before: Record<string, unknown>;
  after: Record<string, unknown>;
}): string[] => {
  const keysAfter = new Set(Object.keys(input.after));
  return Object.keys(input.before).filter((key) => !keysAfter.has(key));
};
