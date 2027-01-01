import type { IsoDuration } from 'iso-time';

import { asCoreOfCpuOverWall } from './asCoreOfCpuOverWall';

const CASES: {
  description: string;
  cpu: IsoDuration | null;
  wall: IsoDuration | null;
  expect: string | null;
}[] = [
  {
    description: 'two cores busy',
    cpu: 'PT20S',
    wall: 'PT10S',
    expect: 'CORE 2',
  },
  { description: 'no cpu known', cpu: null, wall: 'PT10S', expect: null },
  { description: 'no wall known', cpu: 'PT20S', wall: null, expect: null },
  { description: 'a wall of zero', cpu: 'PT20S', wall: 'PT0S', expect: null },
];

describe('asCoreOfCpuOverWall', () => {
  CASES.forEach((thisCase) =>
    it(thisCase.description, () =>
      expect(asCoreOfCpuOverWall(thisCase)).toEqual(thisCase.expect),
    ),
  );
});
