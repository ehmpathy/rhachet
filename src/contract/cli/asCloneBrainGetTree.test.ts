import { given, then } from 'test-fns';

import {
  asSamplePinSinceMasked,
  genSampleCloneBrainPin,
  SAMPLE_PIN_SINCE,
} from '@src/.test/assets/genSampleCloneBrainPin';

import { asCloneBrainGetTree } from './asCloneBrainGetTree';

describe('asCloneBrainGetTree', () => {
  given('[case1] an unpinned clone', () => {
    then('the choice reads unrecorded, never a guess', () => {
      const tree = asCloneBrainGetTree({ addressShown: '@:seat', pin: null });
      expect(tree).toContain('choice = unrecorded');
      expect(tree).toContain('pin = none');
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
});
