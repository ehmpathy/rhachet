import type { AwsSsoLoginInflight, AwsSsoLoginInflightExpected } from './index';

/**
 * .what = check that the record on disk is still the one a caller judged spent
 * .why = the record is shared by every keyrack process on the box; between a caller's read and
 *        its delete, a peer may drop the spent record and claim the slot anew. a delete that
 *        does not compare first would wipe the peer's live login
 *
 * .note = a bare claim has no pid to compare, so it is matched by its write time
 */
export const isAwsSsoLoginInflightExpected = (input: {
  found: AwsSsoLoginInflight | 'claimed' | null;
  writtenAtMs: number | null;
  expect: AwsSsoLoginInflightExpected;
}): boolean => {
  // a bare claim matches only the claim the caller saw, by its write time
  if ('claimWrittenAtMs' in input.expect)
    return (
      input.found === 'claimed' &&
      input.writtenAtMs === input.expect.claimWrittenAtMs
    );

  // a record matches only the same poller, by pid and start
  if (input.found === null || input.found === 'claimed') return false;
  return (
    input.found.pid === input.expect.pid &&
    input.found.startedAt === input.expect.startedAt
  );
};
