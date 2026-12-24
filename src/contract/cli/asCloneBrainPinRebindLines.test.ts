import { given, then } from 'test-fns';

import { genSampleCloneBrainPin } from '@src/.test/assets/genSampleCloneBrainPin';

import { asCloneBrainPinRebindLines } from './asCloneBrainPinRebindLines';

describe('asCloneBrainPinRebindLines', () => {
  given('[case1] a slug rebound over a pinned prior serial', () => {
    const lines = asCloneBrainPinRebindLines({
      slug: 'seat',
      pinPrior: genSampleCloneBrainPin(),
    });
    then('it names the prior choice and that the seat starts unpinned', () => {
      expect(lines[0]).toContain("@:seat was pinned to 'opus'");
      expect(lines[0]).toContain('starts unpinned');
    });
    then('it hands over the re-pin command, filled in', () => {
      expect(lines.join('\n')).toContain(
        "rhx clone brain set 'opus' --pin --clone @:seat",
      );
    });
    then('the notice is locked', () => {
      expect(lines.join('\n')).toMatchSnapshot();
    });
  });
});
