import { given, then } from 'test-fns';

import { genSampleCloneOndiskInmem } from '@src/.test/assets/genSampleCloneOndiskInmem';

import { asCloneBrainPinRestoreFaultLine } from './asCloneBrainPinRestoreFaultLine';

describe('asCloneBrainPinRestoreFaultLine', () => {
  given('[case1] a slugged clone whose restore hit an fs fault', () => {
    const line = asCloneBrainPinRestoreFaultLine({
      clone: genSampleCloneOndiskInmem({ slug: 'seat' }),
      error: Object.assign(new Error('EISDIR: illegal op on a directory'), {
        code: 'EISDIR',
      }),
    });

    then('it opens with the caution glyph and names the pin file', () => {
      expect(line).toMatch(
        /^🟡 the pin could not be restored after the set failed, so \S+ may name the choice that did not land/,
      );
    });

    then('it names the fault', () => {
      expect(line).toContain('├─ fault = EISDIR: illegal op on a directory');
    });

    then('its tip names the check command for the clone', () => {
      expect(line).toContain('└─ 💡 tip');
      expect(line).toContain('`rhx clone brain get --clone @:seat`');
    });

    then('the rendered line is stable', () => {
      expect(line).toMatchSnapshot();
    });
  });

  given('[case2] a slugless clone', () => {
    const line = asCloneBrainPinRestoreFaultLine({
      clone: genSampleCloneOndiskInmem({ slug: null }),
      error: Object.assign(new Error('EACCES: permission denied'), {
        code: 'EACCES',
      }),
    });

    then('its tip addresses the clone by its short serial', () => {
      expect(line).toContain('`rhx clone brain get --clone @:49b41f88`');
    });

    then('the rendered line is stable', () => {
      expect(line).toMatchSnapshot();
    });
  });
});
