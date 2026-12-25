import { given, then } from 'test-fns';

import { genSampleCloneBrainPin } from '@src/.test/assets/genSampleCloneBrainPin';

import { asCloneBrainUnpinTree } from './asCloneBrainUnpinTree';

describe('asCloneBrainUnpinTree', () => {
  given('[case1] a pinned clone', () => {
    then('it reports the pin lifted and the brain unchanged', () => {
      const tree = asCloneBrainUnpinTree({
        addressShown: '@:seat',
        pinPrior: { status: 'pinned', pin: genSampleCloneBrainPin() },
      });
      expect(tree).toContain('pin lifted on @:seat');
      expect(tree).toContain('choice = opus, unchanged');
      expect(tree).toMatchSnapshot();
    });
  });

  given('[case2] an unpinned clone', () => {
    then('it reports a no-op', () => {
      const tree = asCloneBrainUnpinTree({
        addressShown: '@:seat',
        pinPrior: { status: 'absent' },
      });
      expect(tree).toContain('no pin on @:seat');
      expect(tree).toContain('naught to lift');
      expect(tree).toMatchSnapshot();
    });
  });

  given('[case3] a clone with a corrupt pin record', () => {
    then('it reports the record cleared, with no choice to name', () => {
      const tree = asCloneBrainUnpinTree({
        addressShown: '@:seat',
        pinPrior: { status: 'corrupt', why: 'bad json', parsed: null },
      });
      expect(tree).toContain('pin lifted on @:seat');
      expect(tree).toContain(
        'the record was corrupt, bad json, and is cleared',
      );
      expect(tree).toMatchSnapshot();
    });
  });
});
