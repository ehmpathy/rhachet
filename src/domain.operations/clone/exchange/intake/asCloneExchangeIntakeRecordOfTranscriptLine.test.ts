import { given, then, when } from 'test-fns';

import { asCloneExchangeIntakeRecordOfTranscriptLine } from './asCloneExchangeIntakeRecordOfTranscriptLine';

const at = '2026-12-05T14:02:11.204Z';
const asLine = (record: object): string => JSON.stringify(record);

const TEST_CASES = [
  {
    description: 'a typed prompt as a string is a human turn',
    given: {
      line: asLine({
        type: 'user',
        timestamp: at,
        sessionId: 's1',
        message: { content: 'ship it once ci is green' },
      }),
    },
    expect: { text: 'ship it once ci is green' },
  },
  {
    description: 'a typed prompt as text blocks is a human turn',
    given: {
      line: asLine({
        type: 'user',
        timestamp: at,
        message: { content: [{ type: 'text', text: 'also bump the timeout' }] },
      }),
    },
    expect: { text: 'also bump the timeout' },
  },
  {
    description: 'a reminder inside a human turn is cut, the words kept',
    given: {
      line: asLine({
        type: 'user',
        timestamp: at,
        message: {
          content: 'go on<system-reminder>be brief</system-reminder>',
        },
      }),
    },
    expect: { text: 'go on' },
  },
  {
    description: 'a tool result is no human turn',
    given: {
      line: asLine({
        type: 'user',
        timestamp: at,
        message: {
          content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }],
        },
      }),
    },
    expect: { text: null },
  },
  {
    description:
      'a record the brain-cli wrote itself (isMeta) is no human turn',
    given: {
      line: asLine({
        type: 'user',
        isMeta: true,
        timestamp: at,
        message: { content: 'hook context' },
      }),
    },
    expect: { text: null },
  },
  {
    description: 'a compact summary is no human turn',
    given: {
      line: asLine({
        type: 'user',
        isCompactSummary: true,
        timestamp: at,
        message: { content: 'summary' },
      }),
    },
    expect: { text: null },
  },
  {
    description: 'a reminder alone is no human turn',
    given: {
      line: asLine({
        type: 'user',
        timestamp: at,
        message: { content: '<system-reminder>todo list</system-reminder>' },
      }),
    },
    expect: { text: null },
  },
  {
    description: 'local command output is no human turn',
    given: {
      line: asLine({
        type: 'user',
        timestamp: at,
        message: { content: '<local-command-stdout>ok</local-command-stdout>' },
      }),
    },
    expect: { text: null },
  },
  {
    description: 'an interrupt notice is no human turn',
    given: {
      line: asLine({
        type: 'user',
        timestamp: at,
        message: {
          content: [{ type: 'text', text: '[Request interrupted by user]' }],
        },
      }),
    },
    expect: { text: null },
  },
  {
    description: 'the brain reply is no human turn',
    given: {
      line: asLine({
        type: 'assistant',
        timestamp: at,
        message: { content: [{ type: 'text', text: 'done' }] },
      }),
    },
    expect: { text: null },
  },
  {
    description: 'a partial line is no turn, and no fault',
    given: { line: '{"type":"user","timestamp":"2026-12-05T14:0' },
    expect: { text: null },
  },
  {
    description: 'a turn with no timestamp is no turn',
    given: { line: asLine({ type: 'user', message: { content: 'hi' } }) },
    expect: { text: null },
  },
];

describe('asCloneExchangeIntakeRecordOfTranscriptLine', () => {
  given('a line of a clone transcript', () => {
    TEST_CASES.forEach((thisCase) =>
      when(thisCase.description, () => {
        then(
          thisCase.expect.text === null
            ? 'no record'
            : 'a record with the typed words',
          () => {
            const record = asCloneExchangeIntakeRecordOfTranscriptLine({
              line: thisCase.given.line,
              transcript: 'e838071c',
              byte: 1024,
            });
            expect(record?.text ?? null).toEqual(thisCase.expect.text);
          },
        );
      }),
    );
  });

  given('a typed prompt', () => {
    when('it becomes a record', () => {
      then(
        'the record names its transcript, byte, session, and turn time',
        () => {
          const record = asCloneExchangeIntakeRecordOfTranscriptLine({
            line: asLine({
              type: 'user',
              timestamp: at,
              sessionId: 's1',
              message: { content: 'hi' },
            }),
            transcript: 'e838071c',
            byte: 1024,
          });
          expect(record).toMatchObject({
            transcript: 'e838071c',
            byte: 1024,
            session: 's1',
          });
          expect(record?.id).toMatch(/^[0-9a-f]{12}$/);
          expect(record?.at).toEqual(at);
        },
      );
    });
  });
});
