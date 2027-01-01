/**
 * .what = why a prior device code can no longer be redeemed, so a fresh one follows
 */
export type AwsSsoDevicePriorEndedCause =
  | 'expired'
  | 'last-good-passed'
  | 'declined'
  | 'unregistered'
  | 'forgotten';

/**
 * .what = the words per cause: a head on the branch, and a tail on a sub-branch when the head
 *         alone would not say what became of an approval
 * .why = no line of the tree may overflow a terminal; a long reason splits into two lines
 */
const WORDS_BY_CAUSE: Record<
  AwsSsoDevicePriorEndedCause,
  { head: string; tail: string | null }
> = {
  expired: {
    head: '✗ the prior code expired',
    tail: 'an approval of it is lost; a fresh one follows',
  },
  'last-good-passed': {
    head: '✗ the prior code ends in under 2m, not yet approved',
    tail: 'a fresh one follows; an approval of it from now on is lost',
  },
  declined: {
    head: '✗ the sponsor declined the prior code',
    tail: 'a fresh one follows',
  },
  unregistered: {
    head: '✗ aws no longer knows the client of the prior code',
    tail: 'a fresh one follows',
  },
  forgotten: {
    head: '✗ aws no longer knows the prior code',
    tail: 'an approval of it is lost; a fresh one follows',
  },
};

/**
 * .what = the lines a re-run prints, under `which sso login?`, before the fresh code
 * .why = a caller who re-runs must see why the code changed, and whether an approval was lost
 *
 * .note = with no poller, keyrack cannot tell an unapproved code from one approved too late, so the
 *         expired line says an approval of it is lost, never that it was unapproved
 */
export const asAwsSsoDevicePriorEndedLine = (input: {
  cause: AwsSsoDevicePriorEndedCause;
  indent: string;
}): string => {
  const words = WORDS_BY_CAUSE[input.cause];
  const head = `${input.indent}├─ ${words.head}`;
  if (!words.tail) return head;
  return `${head}\n${input.indent}│  └─ ${words.tail}`;
};
