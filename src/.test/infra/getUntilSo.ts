import { MalfunctionError } from 'helpful-errors';

/**
 * .what = looks till it is so, 5 s at most
 * .why = what a test waits on is another process, and a fixed sleep is either too short or a waste
 */
export const getUntilSo = async (isSo: () => boolean): Promise<void> => {
  const until = Date.now() + 5000;
  while (!isSo()) {
    if (Date.now() > until)
      throw new MalfunctionError('it was never so', { isSo: isSo.toString() });
    await new Promise((done) => setTimeout(done, 10));
  }
};
