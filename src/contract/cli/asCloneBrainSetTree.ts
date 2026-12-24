import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';
import type { CloneSayRecord } from '@src/domain.operations/clone/socket/asCloneSayRecord';

/**
 * .what = how a `set` changed the pin
 * .why = the outcomes that name a prior pin carry it, so the tree can never print an absent one
 */
export type CloneBrainSetPinOutcome =
  | { outcome: 'none' }
  | { outcome: 'held' }
  | { outcome: 'unchanged'; prior: CloneBrainPin }
  | { outcome: 'moved'; prior: CloneBrainPin };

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
 * .what = the closing `pin` lines of the set tree, per outcome
 * .why = a held pin hands over its lift command; the other outcomes state one fact
 */
const asPinLines = (input: {
  pin: CloneBrainSetPinOutcome;
  addressCanonical: string;
}): string[] => {
  if (input.pin.outcome === 'held')
    return [
      '   └─ pin = held',
      '      └─ lift it',
      `         └─ rhx clone brain unpin --clone ${input.addressCanonical}`,
    ];
  if (input.pin.outcome === 'unchanged')
    return [`   └─ pin = held, unchanged since ${input.pin.prior.since}`];
  if (input.pin.outcome === 'moved')
    return [`   └─ pin = moved, from ${input.pin.prior.choice}`];
  return ['   └─ pin = none'];
};

/**
 * .what = render the stdout tree of `rhx clone brain set`
 * .why = one owner for the shape, so the verb stays a narrative and the stdout is unit-tested
 *
 * .note = the header shows the human address; the lift command carries the canonical one,
 *   so a slugless clone's command names its full serial and resolves to one clone
 */
export const asCloneBrainSetTree = (input: {
  addressShown: string;
  addressCanonical: string;
  choice: string;
  said: CloneSayRecord;
  pin: CloneBrainSetPinOutcome;
}): string =>
  [
    `😶🧠 brain set on ${input.addressShown}`,
    `   ├─ choice = ${input.choice}`,
    `   ├─ said = ${asSaidPhrase({ verdict: input.said.verdict })}`,
    ...asPinLines({ pin: input.pin, addressCanonical: input.addressCanonical }),
  ].join('\n');
