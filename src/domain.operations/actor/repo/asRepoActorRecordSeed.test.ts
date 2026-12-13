import { asRepoActorRecordSeed } from './asRepoActorRecordSeed';

const TEST_CASES = [
  {
    description: 'seeds every linked package slug plus any, and no lens',
    given: {
      refsLinked: [
        { repo: '.this', role: 'any' },
        { repo: '.this', role: 'persona.carol' },
        { repo: 'ehmpathy', role: 'mechanic' },
        { repo: 'bhrain', role: 'driver' },
      ],
    },
    expect: { output: ['any', 'driver', 'mechanic'] },
  },
  {
    description: 'omits any when role=any is not linked',
    given: { refsLinked: [{ repo: 'ehmpathy', role: 'mechanic' }] },
    expect: { output: ['mechanic'] },
  },
  {
    description: 'a slug linked twice is seeded once',
    given: {
      refsLinked: [
        { repo: 'ehmpathy', role: 'reviewer' },
        { repo: 'bhrain', role: 'reviewer' },
      ],
    },
    expect: { output: ['reviewer'] },
  },
  {
    description: 'naught linked seeds an empty record',
    given: { refsLinked: [] },
    expect: { output: [] },
  },
];

describe('asRepoActorRecordSeed', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(asRepoActorRecordSeed(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    }),
  );
});
