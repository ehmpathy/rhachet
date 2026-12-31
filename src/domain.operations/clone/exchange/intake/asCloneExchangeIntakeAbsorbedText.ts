/**
 * .what = the tree `rhx clone intake set --as absorbed` prints after it moves a cursor
 * .why = the human sees where the cursor was, where it is, and how many records it now owes
 */
export const asCloneExchangeIntakeAbsorbedText = (input: {
  consumer: string;
  through: string;
  was: string | null;
  now: string;
  absorbed: number;
  behind: number;
}): string =>
  [
    `📥 clone intake set --as absorbed --for ${input.consumer} --through ${input.through}`,
    '   ├─ cursor',
    `   │  ├─ was = ${input.was ?? 'none yet'}`,
    `   │  └─ now = ${input.now}`,
    `   └─ ${input.absorbed} ${input.absorbed === 1 ? 'record' : 'records'} absorbed, ${input.behind} behind`,
  ].join('\n');
