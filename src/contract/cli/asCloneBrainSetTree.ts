import type { CloneBrainSetPinOutcome } from '@src/domain.operations/clone/brain/asCloneBrainPinOutcome';
import type { CloneSayRecord } from '@src/domain.operations/clone/socket/asCloneSayRecord';

/**
 * .what = the `said = …` phrase for the say a `set` sent
 * .why = a `/model` is a client command, so its usual verdict is `enqueued` — and the
 *   brain-cli takes it at submit, not behind a turn. the phrase says so in one line
 */
const asSaidPhrase = (input: { verdict: CloneSayRecord['verdict'] }): string =>
  input.verdict === 'enqueued'
    ? 'enqueued, the client takes it at submit'
    : input.verdict;

/**
 * .what = the last `pin` lines of the set tree, per outcome
 * .why = a fresh pin hands over its lift command as a tip, and a set with no pin hands over
 *   the pin command; the other outcomes say one fact
 */
const asPinLines = (input: {
  pin: CloneBrainSetPinOutcome;
  addressShown: string;
  choice: string;
}): string[] => {
  if (input.pin.outcome === 'held')
    return [
      '   └─ pin = held',
      '      └─ 💡 tip',
      `         └─ lift it with \`rhx clone brain unpin --clone ${input.addressShown}\``,
    ];
  if (input.pin.outcome === 'unchanged')
    return [`   └─ pin = held, unchanged since ${input.pin.prior.since}`];
  if (input.pin.outcome === 'moved')
    return [`   └─ pin = moved, from ${input.pin.prior.choice}`];
  return [
    '   └─ pin = none',
    '      └─ 💡 tip',
    `         └─ pin it with \`rhx clone brain set '${input.choice}' --pin --clone ${input.addressShown}\``,
  ];
};

/**
 * .what = render the stdout tree of `rhx clone brain set`
 * .why = one owner for the shape, so the verb stays a narrative and the stdout is unit-tested
 *
 * .note = a human channel, so the lift command carries the human address the header
 *   shows; a short serial finds one clone, as every 4+ hex prefix does
 */
export const asCloneBrainSetTree = (input: {
  addressShown: string;
  choice: string;
  said: CloneSayRecord;
  pin: CloneBrainSetPinOutcome;
}): string =>
  [
    `😶🧠 brain set on ${input.addressShown}`,
    `   ├─ choice = ${input.choice}`,
    `   ├─ said = ${asSaidPhrase({ verdict: input.said.verdict })}`,
    ...asPinLines({
      pin: input.pin,
      addressShown: input.addressShown,
      choice: input.choice,
    }),
  ].join('\n');
