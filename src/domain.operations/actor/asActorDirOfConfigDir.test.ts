import { then } from 'test-fns';

import { asActorDirOfConfigDir } from './asActorDirOfConfigDir';

describe('asActorDirOfConfigDir', () => {
  const CASES: Array<{
    description: string;
    configDir: string | null;
    expect: string | null;
  }> = [
    {
      description: 'an actor brain dir names its actor dir',
      configDir: '/r/.agent/.actors/actor.via.hash=abc/brain/.claude',
      expect: '/r/.agent/.actors/actor.via.hash=abc',
    },
    {
      description: 'slashes at the end are dropped',
      configDir: '/r/.agent/.actors/actor.via.hash=abc/brain/.claude//',
      expect: '/r/.agent/.actors/actor.via.hash=abc',
    },
    {
      description: 'a plain home config dir names no actor',
      configDir: '/home/h/.claude',
      expect: null,
    },
    {
      description: 'a null config dir names no actor',
      configDir: null,
      expect: null,
    },
  ];
  CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(asActorDirOfConfigDir({ configDir: thisCase.configDir })).toEqual(
        thisCase.expect,
      );
    }),
  );
});
