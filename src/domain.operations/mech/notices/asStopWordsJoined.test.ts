import { asStopWordsJoined } from './asStopWordsJoined';

const NONE = { refused: '', crashed: '', jsons: [], person: '' };
const RADIO = '{"systemMessage":"a task waits"}';

const CASES: {
  description: string;
  given: Partial<Parameters<typeof asStopWordsJoined>[0]>;
  expect: Record<string, unknown>;
}[] = [
  {
    description: 'a refusal, and a word for the person: one json has both',
    given: { refused: 'mend the typo\n', person: 'a keeper is up\n' },
    expect: {
      decision: 'block',
      reason: 'mend the typo',
      systemMessage: 'a keeper is up',
    },
  },
  {
    description: 'a peer’s word, a crash, and ours: in that order',
    given: { jsons: [RADIO], crashed: 'it broke', person: 'a keeper is up' },
    expect: { systemMessage: 'a task waits\n\nit broke\n\na keeper is up' },
  },
  {
    description: 'a peer that refuses by its own json: each one’s text',
    given: {
      refused: 'a stone is next',
      jsons: [RADIO, '{"decision":"block","reason":"tests are red"}'],
    },
    expect: {
      decision: 'block',
      reason: 'a stone is next\n\ntests are red',
      systemMessage: 'a task waits',
    },
  },
  {
    description: 'any other field: of the strongest json alone',
    given: {
      jsons: [
        '{"suppressOutput":true,"systemMessage":"one"}',
        '{"decision":"block","reason":"red","continue":true}',
      ],
    },
    expect: {
      continue: true,
      decision: 'block',
      reason: 'red',
      systemMessage: 'one',
    },
  },
  {
    description: 'a refusal with no reason: it refuses still',
    given: { jsons: ['{"decision":"block"}'] },
    expect: {
      decision: 'block',
      reason: 'a hook refused this stop, and gave no reason',
    },
  },
  {
    description: 'what is no json, or no object: no word of it, and no throw',
    given: { jsons: ['{oops', '[1]', 'null'], person: 'a keeper is up' },
    expect: { systemMessage: 'a keeper is up' },
  },
];

describe('asStopWordsJoined', () => {
  CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const json = asStopWordsJoined({ ...NONE, ...thisCase.given });
      expect(JSON.parse(json)).toEqual(thisCase.expect);
      expect(json).toMatchSnapshot();
    }),
  );
});
