import { given, then, when } from 'test-fns';

import { genSampleErrnoError } from '@src/.test/assets/genSampleErrnoError';

import { withDiskRefusalAsNull } from './withDiskRefusalAsNull';

describe('withDiskRefusalAsNull', () => {
  given('[case1] some work', () => {
    when('[t0] it is done', () => {
      then('what it came to is given back', () => {
        expect(withDiskRefusalAsNull(() => 'a wave')).toEqual('a wave');
      });
    });

    when('[t1] the disk would not take it', () => {
      then('it is null', () => {
        const refused = withDiskRefusalAsNull(() => {
          throw genSampleErrnoError({ code: 'ENOSPC' });
        });
        expect(refused).toEqual(null);
      });
    });

    when('[t2] it broke for any other cause', () => {
      then('that is thrown on', () => {
        const wipeout = new TypeError('ours');
        expect(() =>
          withDiskRefusalAsNull(() => {
            throw wipeout;
          }),
        ).toThrow(wipeout);
      });
    });
  });
});
