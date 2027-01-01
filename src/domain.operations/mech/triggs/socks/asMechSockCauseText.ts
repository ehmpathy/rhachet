import type { MechSockTriggCause } from '@src/domain.objects/mech/MechSockEventRecord';

/** each cause that is a word of ours; an exit says itself, and any other is a budget's key */
const WORDS: Record<string, string> = {
  'skill-full': 'its skill is full',
  'role-full': 'its role is full',
  'repo-full': 'this repo is full',
  quarantined: 'it is quarantined',
  'keeper-in-fence': "it keeps a process up, which a disk budget can't have",
  unknown: 'its gate gave a reason that this rhachet has no word for',
  'role-spent': "its role's budget ran out",
  'repo-spent': "this repo's budget ran out",
  'box-kill': 'the box of what it keeps up broke its budget',
  interrupted: 'it was interrupted',
  timedout: 'it ran out of time',
  lost: 'its watch ended before it did',
  'last-invocation-alive': 'its last invocation is still at work',
  unseen: "this checkout doesn't say whether it is wanted",
  'no-recipient': 'the clone it was for is gone',
  'trigg-gone': 'its trigg is gone',
} satisfies Record<
  Exclude<MechSockTriggCause, `exit ${number}` | `${string}.${string}`>,
  string
>;

/**
 * .what = why an event was left as it is, or how an invocation went, in words that a person reads
 * .why = the cause itself is a name that the ledger and json go by, and says little to whoever has to cure it
 */
export const asMechSockCauseText = (input: {
  cause: MechSockTriggCause;
}): string => {
  const { cause } = input;
  if (/^exit \d+$/.test(cause)) return cause;
  return WORDS[cause] ?? `it broke its ${cause}`;
};
