/**
 * .what = the clone whose strikes and quarantines an invocation's are: that of an event of one clone's; null
 *   for any other trigg, whose are all clones'
 */
export const asCloneOfReach = (input: {
  trigg: string;
  clone: string | null;
}): string | null => (input.trigg.startsWith('sock://') ? input.clone : null);
