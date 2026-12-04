/**
 * .what = decide whether a bare claim (a slot taken, no pid yet written) was abandoned
 * .why = a claimant that died before it wrote its pid would hold the slot forever; past this age
 *        a peer may clear it. a claim whose age cannot be read (it vanished) is not stale
 */
export const isAwsSsoLoginClaimStale = (input: {
  ageMs: number | null;
  staleMs: number;
}): boolean => input.ageMs !== null && input.ageMs > input.staleMs;
