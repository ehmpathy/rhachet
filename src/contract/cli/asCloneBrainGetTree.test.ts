import { given, then } from 'test-fns';

import {
  asSamplePinSinceMasked,
  genSampleCloneBrainPin,
  SAMPLE_PIN_SINCE,
} from '@src/.test/assets/genSampleCloneBrainPin';
import { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';

import { asCloneBrainGetTree } from './asCloneBrainGetTree';

describe('asCloneBrainGetTree', () => {
  given('[case1] an unpinned clone', () => {
    then('the choice reads unrecorded, never a guess', () => {
      const tree = asCloneBrainGetTree({ addressShown: '@:seat', pin: null });
      expect(tree).toContain('choice = unrecorded');
      expect(tree).toContain('pin = none');
      expect(tree).toMatchSnapshot();
    });
  });

  given('[case2] a pinned clone', () => {
    then('it shows the choice, the time, and the author', () => {
      const tree = asCloneBrainGetTree({
        addressShown: '@:seat',
        pin: genSampleCloneBrainPin(),
      });
      expect(tree).toContain('choice = opus, as last set via rhx');
      expect(tree).toContain(`since = ${SAMPLE_PIN_SINCE}`);
      expect(tree).toContain('by = human');
      expect(asSamplePinSinceMasked({ text: tree })).toMatchSnapshot();
    });
  });

  given('[case3] a pin set by a slugless clone', () => {
    then('the author shows its short serial, never the full one', () => {
      const tree = asCloneBrainGetTree({
        addressShown: '@:seat',
        pin: new CloneBrainPin({
          ...genSampleCloneBrainPin(),
          by: '@:49b41f88-2b5b-4c50-b69e-b18d2d50dfda',
        }),
      });
      expect(tree).toContain('by = @:49b41f88');
      expect(tree).not.toContain('2b5b-4c50');
      expect(asSamplePinSinceMasked({ text: tree })).toMatchSnapshot();
    });
  });

  given('[case4] a pin set by a slugged clone', () => {
    then('the author shows its slug address as is', () => {
      const tree = asCloneBrainGetTree({
        addressShown: '@:seat',
        pin: new CloneBrainPin({ ...genSampleCloneBrainPin(), by: '@:seat' }),
      });
      expect(tree).toContain('by = @:seat');
      expect(asSamplePinSinceMasked({ text: tree })).toMatchSnapshot();
    });
  });
});
