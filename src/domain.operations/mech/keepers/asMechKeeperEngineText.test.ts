import { asMechKeeperEngineText } from './asMechKeeperEngineText';

const GIVEN = {
  skill: 'skill://repo=.this/role=any/skill=tide.watch',
  engine: { slug: 'docker' },
};

const TEST_CASES = [
  {
    description: 'an engine that is not here is told to no one',
    reach: 'absent',
    output: null,
  },
  {
    description: 'one that a box can have is told to no one',
    reach: 'boxable',
    output: null,
  },
  {
    description: 'one that gave no answer',
    reach: 'mute',
    output:
      '👉 what tide.watch starts by docker has no limit, since docker gave no answer\n',
  },
  {
    description: 'one that runs where no box can be',
    reach: 'unboxable',
    output:
      '👉 what tide.watch starts by docker has no limit, since docker here runs outside your own processes\n',
  },
] as const;

describe('asMechKeeperEngineText', () => {
  for (const { description, reach, output } of TEST_CASES)
    test(description, () => {
      expect(asMechKeeperEngineText({ ...GIVEN, reach })).toEqual(output);
    });
});
