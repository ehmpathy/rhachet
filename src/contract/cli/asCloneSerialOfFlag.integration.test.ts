import { ConstraintError } from 'helpful-errors';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { asCloneSerialOfFlag } from './asCloneSerialOfFlag';

const SERIAL = '0b9c7a5e-3d41-4c8a-9f26-5e7d1a3b8c40';

describe('asCloneSerialOfFlag', () => {
  const gitroot = genTempDir({ slug: 'clone-serial-of-flag', git: true });

  given('[case1] a flag that was left out', () => {
    when('[t0] it is read', () => {
      then('it is null, as no clone was named', () => {
        expect(
          asCloneSerialOfFlag({ flag: '--clone', raw: undefined }, { gitroot }),
        ).toBeNull();
      });
    });
  });

  given('[case2] a whole serial, of a clone that is no more', () => {
    when('[t0] it is read', () => {
      then('it is that serial, by its letters, with no lookup', () => {
        expect(
          asCloneSerialOfFlag(
            { flag: '--for-clone', raw: `@:${SERIAL}` },
            { gitroot },
          ),
        ).toEqual(SERIAL);
      });
    });
  });

  given('[case3] a slug that no clone here has', () => {
    when('[t0] it is read', () => {
      then('it is refused, with the flag, and a fix', async () => {
        const error = await getError(async () =>
          asCloneSerialOfFlag(
            { flag: '--clone', raw: '@:driver' },
            { gitroot },
          ),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain("no clone here is '@:driver'");
        expect(error.message).toContain('rhx clone list');
        expect(error.message).toContain('mend --clone, or leave it out');
        expect(error.message).toMatchSnapshot();
      });
    });
  });

  given('[case4] a word that is no clone address', () => {
    when('[t0] it is read', () => {
      then('it is refused, with the address it may have meant', async () => {
        const error = await getError(async () =>
          asCloneSerialOfFlag({ flag: '--clone', raw: 'driver' }, { gitroot }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain("did you mean '@:driver'");
        expect(error.message).toMatchSnapshot();
      });
    });
  });
});
