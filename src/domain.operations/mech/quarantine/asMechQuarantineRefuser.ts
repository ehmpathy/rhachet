/**
 * .what = who turns away what a quarantine reaches: the dispatcher for a hook, and rhx itself for any other trigg
 * .why  = a refusal names who refused, so its reader knows where the block came from
 *
 * .note = a null trigg is every trigg, so both are named
 */
export const asMechQuarantineRefuser = (input: {
  trigg: string | null;
}): string => {
  if (input.trigg === null) return 'rhx, and brain.hooks.dispatch for a hook';
  return input.trigg.startsWith('hook://') ? 'brain.hooks.dispatch' : 'rhx';
};
