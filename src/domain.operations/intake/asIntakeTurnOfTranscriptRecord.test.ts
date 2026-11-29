import { then } from 'test-fns';

import { asIntakeArrivalMsOfId } from './asIntakeArrivalMsOfId';
import { asIntakeIdOfTurn } from './asIntakeIdOfTurn';
import { asIntakeTurnOfTranscriptRecord } from './asIntakeTurnOfTranscriptRecord';

const MARKS = { drop: ['📞 text from'], doubt: ['🦫 '] };
const AT = '2026-11-29T06:00:00.000Z';

/**
 * .what = a claude user record of one text
 */
const asUserRecord = (input: {
  content: unknown;
  isMeta?: boolean;
}): Record<string, unknown> => ({
  type: 'user',
  timestamp: AT,
  ...(input.isMeta ? { isMeta: true } : {}),
  message: { role: 'user', content: input.content },
});

describe('asIntakeTurnOfTranscriptRecord', () => {
  const TEST_CASES = [
    {
      description: 'a typed turn is kept as the human words',
      record: asUserRecord({
        content: 'skip the units for now, ship the rest first',
      }),
      expect: {
        kind: 'keep',
        text: 'skip the units for now, ship the rest first',
        at: AT,
        origin: 'human',
      },
    },
    {
      description: 'an assistant record is no turn',
      record: { type: 'assistant', message: { content: 'ok' } },
      expect: { kind: 'none' },
    },
    {
      description: 'a tool result is no turn',
      record: asUserRecord({
        content: [{ type: 'tool_result', content: 'done' }],
      }),
      expect: { kind: 'none' },
    },
    {
      description: 'a stop hook injection is dropped by the harness mark',
      record: asUserRecord({
        content: 'Stop hook feedback:\n🦉 where were we?',
      }),
      expect: { kind: 'drop', mark: 'Stop hook feedback:' },
    },
    {
      description: 'a send with a role mark is dropped',
      record: asUserRecord({ content: '📞 text from @:foreman: rebase now' }),
      expect: { kind: 'drop', mark: '📞 text from' },
    },
    {
      description: 'a claude meta turn is dropped',
      record: asUserRecord({ content: 'continue', isMeta: true }),
      expect: { kind: 'drop', mark: 'isMeta' },
    },
    {
      description:
        'a reminder claude appends to a typed turn is cut, the rest kept',
      record: asUserRecord({
        content: [
          { type: 'text', text: 'why does check-permissions still trip?' },
          { type: 'text', text: '<system-reminder>be brief</system-reminder>' },
        ],
      }),
      expect: {
        kind: 'keep',
        text: 'why does check-permissions still trip?',
        at: AT,
        origin: 'human',
      },
    },
    {
      description:
        'a turn with no mark that opens on a role doubt prefix is kept, doubtful',
      record: asUserRecord({ content: '🦫 run the units suite again' }),
      expect: {
        kind: 'keep',
        text: '🦫 run the units suite again',
        at: AT,
        origin: 'doubtful',
      },
    },
    {
      description: 'a pasted treestruct is kept, doubtful, never dropped',
      record: asUserRecord({
        content: 'look at this\n├─ a\n├─ b\n└─ c',
      }),
      expect: {
        kind: 'keep',
        text: 'look at this\n├─ a\n├─ b\n└─ c',
        at: AT,
        origin: 'doubtful',
      },
    },
  ];
  TEST_CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(
        asIntakeTurnOfTranscriptRecord({
          record: thisCase.record,
          marks: MARKS,
        }),
      ).toEqual(thisCase.expect);
    }),
  );
});

describe('asIntakeIdOfTurn', () => {
  then('an id sorts by its arrival', () => {
    const earlier = asIntakeIdOfTurn({
      arrivalMs: 1_800_000_000_000,
      transcript: '/t',
      byte: 900,
    });
    const later = asIntakeIdOfTurn({
      arrivalMs: 1_800_000_000_001,
      transcript: '/t',
      byte: 0,
    });
    expect(earlier < later).toBe(true);
    expect(earlier).toMatch(/^[0-9A-HJKMNP-TV-Z]{10}[0-9A-F]{6}$/);
  });

  then('the same arrival and place cast the same id', () => {
    expect(
      asIntakeIdOfTurn({ arrivalMs: 5, transcript: '/t', byte: 3 }),
    ).toEqual(asIntakeIdOfTurn({ arrivalMs: 5, transcript: '/t', byte: 3 }));
  });
});

describe('asIntakeArrivalMsOfId', () => {
  then('it decodes the arrival an id was cast with', () => {
    const id = asIntakeIdOfTurn({
      arrivalMs: 1_800_000_000_123,
      transcript: '/t',
      byte: 0,
    });
    expect(asIntakeArrivalMsOfId({ id })).toEqual(1_800_000_000_123);
  });

  then('an id of another shape decodes to null', () => {
    expect(asIntakeArrivalMsOfId({ id: 'short' })).toEqual(null);
    expect(asIntakeArrivalMsOfId({ id: 'UUUUUUUUUU000000' })).toEqual(null);
  });
});
