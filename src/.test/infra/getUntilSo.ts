import { MalfunctionError } from 'helpful-errors';
import { type IsoDuration, toMilliseconds } from 'iso-time';

/**
 * .what = looks till it is so, 5 s at most unless its caller says more
 * .why = what a test waits on is another process, and a fixed sleep is either too short or a waste
 */
export const getUntilSo = async (
  isSo: () => boolean | Promise<boolean>,
  within: IsoDuration = 'PT5S',
): Promise<void> => {
  const until = Date.now() + toMilliseconds(within);
  while (!(await isSo())) {
    if (Date.now() > until)
      throw new MalfunctionError('it was never so', {
        isSo: isSo.toString(),
        within,
      });
    await new Promise((done) => setTimeout(done, 10));
  }
};
