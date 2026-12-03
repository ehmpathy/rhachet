/**
 * .what = whether a claude reply timestamp is present but not a time
 * .why = a stamp like `"unknown"` would throw at the cast; the drift check and the grant read both ask
 *   it first, so such a reply degrades to unreadable or unknown, never fails the whole read (r7)
 * .note = absent, null and `""` are no time, never a fault: the provider sends `""` for a reset it
 *   does not know
 */
export const isClaudeTimeStampUnparseable = (input: {
  value: unknown;
}): boolean => {
  if (input.value === undefined || input.value === null || input.value === '')
    return false;
  if (typeof input.value !== 'string') return true;
  return Number.isNaN(new Date(input.value).getTime());
};
