import { asMechNodeMax, type MechNodeLook } from './asMechNodeMax';

const TEST_CASES: {
  description: string;
  looks: MechNodeLook[];
  expect: ReturnType<typeof asMechNodeMax>;
}[] = [
  {
    description: 'its own max rose within the span: that is exact',
    looks: [
      { node: 'a', now: 10, max: 30 },
      { node: 'a', now: 20, max: 80 },
    ],
    expect: { seen: 80, neverPast: null },
  },
  {
    description:
      'it did not: the most that was seen, and what it was never past',
    looks: [
      { node: 'a', now: 10, max: 80 },
      { node: 'a', now: 20, max: 80 },
    ],
    expect: { seen: 20, neverPast: 80 },
  },
  {
    description: '🔴 a reboot midway hides no peak from before it',
    looks: [
      { node: 'monday', now: 1, max: 2 },
      { node: 'monday', now: 3.8, max: 3.8 },
      { node: 'since', now: 1, max: 1 },
    ],
    expect: { seen: 3.8, neverPast: null },
  },
  {
    description:
      'a new node whose first max is above the old one: no rise of either',
    looks: [
      { node: 'old', now: 10, max: 20 },
      { node: 'new', now: 15, max: 90 },
    ],
    expect: { seen: 15, neverPast: 90 },
  },
  {
    description: 'two looks in either order are one figure',
    looks: [
      { node: 'a', now: 20, max: 80 },
      { node: 'a', now: 10, max: 30 },
    ],
    expect: { seen: 80, neverPast: null },
  },
  {
    description: 'two worktrees: the higher, never a blend',
    looks: [
      { node: 'a', now: 40, max: 40 },
      { node: 'b', now: 60, max: 60 },
    ],
    expect: { seen: 60, neverPast: null },
  },
  {
    description: 'no max on this kernel: the most that was seen, alone',
    looks: [
      { node: 'a', now: 40, max: null },
      { node: 'a', now: 50, max: null },
    ],
    expect: { seen: 50, neverPast: null },
  },
  { description: 'no look at all', looks: [], expect: null },
];

describe('asMechNodeMax', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asMechNodeMax({ looks: thisCase.looks })).toEqual(thisCase.expect);
    }),
  );

  test('🔴 a busy box has more looks than a call has room for arguments', () => {
    const looks = Array.from({ length: 200_000 }, (_, at) => ({
      node: 'a',
      now: at,
      max: at,
    }));
    expect(asMechNodeMax({ looks })).toEqual({
      seen: 199_999,
      neverPast: null,
    });
  });
});
