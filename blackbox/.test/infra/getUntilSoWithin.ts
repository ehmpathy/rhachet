import { UnexpectedCodePathError } from 'helpful-errors';
import { type IsoDuration, toMilliseconds } from 'iso-time';

/**
 * .what = looks till it is so, for as long as its caller says
 * .why = a wake is started by systemd, and may enroll, compile, and run a skill on a box at work: seconds, and not
 *   the moment that `getUntilSo` waits. a real tick is a minute away
 */
export const getUntilSoWithin = async (
  isSo: () => boolean | Promise<boolean>,
  within: IsoDuration = 'PT60S',
): Promise<void> => {
  const until = Date.now() + toMilliseconds(within);
  while (!(await isSo())) {
    if (Date.now() > until)
      throw new UnexpectedCodePathError('it was never so', {
        isSo: isSo.toString(),
        within,
      });
    await new Promise((done) => setTimeout(done, 100));
  }
};
