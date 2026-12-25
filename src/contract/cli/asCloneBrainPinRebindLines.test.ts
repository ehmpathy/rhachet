import { given, then } from 'test-fns';

import { genSampleCloneBrainPin } from '@src/.test/assets/genSampleCloneBrainPin';

import { asCloneBrainPinRebindLines } from './asCloneBrainPinRebindLines';

const serial = '49b41f88-0000-4000-8000-000000000000';

describe('asCloneBrainPinRebindLines', () => {
  given('[case1] a slug rebound over a pinned prior serial', () => {
    const lines = asCloneBrainPinRebindLines({
      isRebound: true,
      slug: 'seat',
      serial,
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

  given('[case2] an enroll with no pin left behind', () => {
    then('a fresh enroll says naught', () => {
      expect(
        asCloneBrainPinRebindLines({
          isRebound: false,
          slug: 'seat',
          serial,
          pinPrior: genSampleCloneBrainPin(),
        }),
      ).toEqual([]);
    });
    then('a rebind over an unpinned serial says naught', () => {
      expect(
        asCloneBrainPinRebindLines({
          isRebound: true,
          slug: 'seat',
          serial,
          pinPrior: null,
        }),
      ).toEqual([]);
    });
    then('a slugless enroll says naught', () => {
      expect(
        asCloneBrainPinRebindLines({
          isRebound: true,
          slug: null,
          serial,
          pinPrior: genSampleCloneBrainPin(),
        }),
      ).toEqual([]);
    });
  });
});
