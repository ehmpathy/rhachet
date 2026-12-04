import { given, then, when } from 'test-fns';

import { asAwsSsoLoginDetachCause } from './asAwsSsoLoginDetachCause';

const BASE = {
  isLiveReader: false,
  isPromptOut: false,
  firstOutputAtMs: null,
  watchedSinceMs: 0,
  nowMs: 0,
  silenceMs: 15_000,
};

const TEST_CASES = [
  {
    description: 'a live reader never detaches',
    given: { ...BASE, isLiveReader: true, isPromptOut: true, nowMs: 99_000 },
    expected: null,
  },
  {
    description: 'no reader, the prompt is out',
    given: { ...BASE, isPromptOut: true },
    expected: 'prompt',
  },
  {
    description: 'no reader, silent inside the window',
    given: { ...BASE, nowMs: 14_999 },
    expected: null,
  },
  {
    description: 'no reader, silent past the window',
    given: { ...BASE, nowMs: 15_000 },
    expected: 'silence',
  },
  {
    description: 'no reader, the cli spoke but no prompt yet',
    given: { ...BASE, firstOutputAtMs: 100, nowMs: 99_000 },
    expected: null,
  },
] as const;

describe('asAwsSsoLoginDetachCause', () => {
  TEST_CASES.map((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the detach is judged', () => {
        then(`it is ${String(thisCase.expected)}`, () => {
          expect(asAwsSsoLoginDetachCause(thisCase.given)).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});
