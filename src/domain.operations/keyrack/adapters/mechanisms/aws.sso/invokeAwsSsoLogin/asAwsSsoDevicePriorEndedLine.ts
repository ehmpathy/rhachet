/**
 * .what = why a prior device code can no longer be redeemed, so a fresh one follows
 */
export type AwsSsoDevicePriorEndedCause =
  | 'expired'
  | 'last-good-passed'
  | 'declined'
  | 'unregistered';

const LINE_BY_CAUSE: Record<AwsSsoDevicePriorEndedCause, string> = {
  expired:
    '✗ the prior code expired before this re-run; an approval of it is lost — a fresh one follows',
  'last-good-passed':
    '✗ the prior code ends in under 2m, not yet approved; a fresh one follows, and an approval of the prior code from now on is lost',
  declined: '✗ the sponsor declined the prior code; a fresh one follows',
  unregistered:
    '✗ aws no longer knows the client of the prior code; a fresh one follows',
};

/**
 * .what = the line a re-run prints, under `which sso login?`, before the fresh code
 * .why = a caller who re-runs must see why the code changed, and whether an approval was lost
 *
 * .note = with no poller, keyrack cannot tell an unapproved code from one approved too late, so the
 *         expired line says an approval of it is lost, never that it was unapproved
 */
export const asAwsSsoDevicePriorEndedLine = (input: {
  cause: AwsSsoDevicePriorEndedCause;
  indent: string;
}): string => `${input.indent}├─ ${LINE_BY_CAUSE[input.cause]}`;
