import { given, then } from 'test-fns';

import { genSampleCloneOndiskInmem } from '@src/.test/assets/genSampleCloneOndiskInmem';

import { getCloneBrainPinPath } from './getCloneBrainPinPath';

describe('getCloneBrainPinPath', () => {
  given('[case1] a clone of the repo actor', () => {
    then('the pin file sits in that clone dir, named brain.pin.json', () => {
      const path = getCloneBrainPinPath({
        clone: genSampleCloneOndiskInmem({ slug: 'seat' }),
      });
      expect(path).toEqual(
        '/repo/.agent/.actors/actor.via.repo=ambient/clones/serial=49b41f88-0000-4000-8000-000000000000/brain.pin.json',
      );
    });
  });
});
