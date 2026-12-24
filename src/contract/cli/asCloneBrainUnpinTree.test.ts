import { given, then } from 'test-fns';

import { genSampleCloneBrainPin } from '@src/.test/assets/genSampleCloneBrainPin';

import { asCloneBrainUnpinTree } from './asCloneBrainUnpinTree';

describe('asCloneBrainUnpinTree', () => {
  given('[case1] a pinned clone', () => {
    then('it reports the pin lifted and the brain unchanged', () => {
      const tree = asCloneBrainUnpinTree({
        addressShown: '@:seat',
        pinPrior: genSampleCloneBrainPin(),
      });
      expect(tree).toContain('pin lifted on @:seat');
      expect(tree).toContain('choice = opus, unchanged');
    });
  });

  given('[case2] an unpinned clone', () => {
    then('it reports a no-op', () => {
      const tree = asCloneBrainUnpinTree({
        addressShown: '@:seat',
        pinPrior: null,
      });
      expect(tree).toContain('no pin on @:seat');
      expect(tree).toContain('naught to lift');
    });
  });
});
