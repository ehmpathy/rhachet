import { ConstraintError } from 'helpful-errors';
import { getError, given, then } from 'test-fns';

import { asCloneBrainTargetAddress } from './asCloneBrainTargetAddress';

const usage = 'rhx clone brain get --clone @:<slug|serial>';

describe('asCloneBrainTargetAddress', () => {
  given('[case1] a --clone flag', () => {
    then('it wins over the caller serial', () => {
      expect(
        asCloneBrainTargetAddress({
          cloneFlag: '@:seat',
          callerSerial: 'abc',
          usage,
        }),
      ).toEqual('@:seat');
    });
  });

  given('[case2] no flag, inside a clone', () => {
    then('it targets the caller clone by its full serial', () => {
      expect(
        asCloneBrainTargetAddress({
          cloneFlag: null,
          callerSerial: 'abc',
          usage,
        }),
      ).toEqual('@:abc');
    });
  });

  given('[case3] no flag, outside any clone', () => {
    then('it throws a ConstraintError that names the usage', async () => {
      const error = await getError(async () =>
        asCloneBrainTargetAddress({
          cloneFlag: null,
          callerSerial: null,
          usage,
        }),
      );
      expect(error).toBeInstanceOf(ConstraintError);
      expect(error.message).toContain('not inside one');
      expect(error.message).toContain(usage);
    });
  });
});
