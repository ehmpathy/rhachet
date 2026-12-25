import { given, then } from 'test-fns';

import { genSampleCloneBrainPin } from '@src/.test/assets/genSampleCloneBrainPin';

import { asCloneBrainUnpinTree } from './asCloneBrainUnpinTree';

const liftByHuman = { by: 'human', isSelf: false };

describe('asCloneBrainUnpinTree', () => {
  given('[case1] a pinned clone, lifted by a human', () => {
    then(
      'it reports the pin lifted, the brain unchanged, and the lifter',
      () => {
        const tree = asCloneBrainUnpinTree({
          addressShown: '@:seat',
          pinPrior: { status: 'pinned', pin: genSampleCloneBrainPin() },
          lift: liftByHuman,
        });
        expect(tree).toContain('pin lifted on @:seat');
        expect(tree).toContain('choice = opus, unchanged');
        expect(tree).toContain('└─ by = human');
        expect(tree).not.toContain('lifted its own pin');
        expect(tree).toMatchSnapshot();
      },
    );
  });

  given('[case2] an unpinned clone', () => {
    then('it reports a no-op', () => {
      const tree = asCloneBrainUnpinTree({
        addressShown: '@:seat',
        pinPrior: { status: 'absent' },
        lift: liftByHuman,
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
        lift: liftByHuman,
      });
      expect(tree).toContain('pin lifted on @:seat');
      expect(tree).toContain(
        'the record was corrupt, bad json, and is cleared',
      );
      expect(tree).toContain('└─ by = human');
      expect(tree).toMatchSnapshot();
    });
  });

  given('[case4] a pinned clone that lifts its own pin', () => {
    then('it names the clone as the lifter, with a caution', () => {
      const tree = asCloneBrainUnpinTree({
        addressShown: '@:seat',
        pinPrior: { status: 'pinned', pin: genSampleCloneBrainPin() },
        lift: { by: '@:seat', isSelf: true },
      });
      expect(tree).toContain('└─ by = @:seat');
      expect(tree).toContain(
        '🟡 the pinned clone lifted its own pin, so its next swap meets no pin',
      );
      expect(tree).toMatchSnapshot();
    });
  });

  given('[case5] a pin lifted by a slugless clone', () => {
    then('the lifter shows by its short serial, never the full one', () => {
      const tree = asCloneBrainUnpinTree({
        addressShown: '@:seat',
        pinPrior: { status: 'pinned', pin: genSampleCloneBrainPin() },
        lift: { by: '@:7c3a91d0-0000-4000-8000-000000000000', isSelf: false },
      });
      expect(tree).toContain('└─ by = @:7c3a91d0');
      expect(tree).not.toContain('7c3a91d0-0000');
    });
  });
});
