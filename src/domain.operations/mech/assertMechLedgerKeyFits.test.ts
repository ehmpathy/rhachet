import { ConstraintError } from 'helpful-errors';
import { getError, given, then } from 'test-fns';

import {
  assertMechLedgerKeyFits,
  MECH_LEDGER_KEY_MAX,
} from './assertMechLedgerKeyFits';

const PATH = '.agent/repo=.this/role=ops/mech.yml';

describe('assertMechLedgerKeyFits', () => {
  given('[case1] a key at the cut', () => {
    then('it fits', () => {
      expect(() =>
        assertMechLedgerKeyFits({
          key: 'k'.repeat(MECH_LEDGER_KEY_MAX),
          path: PATH,
          lineName: 'x',
        }),
      ).not.toThrow();
    });
  });

  given('[case2] a key one char past the cut', () => {
    then('it is refused, with the file, the line, and the fix', async () => {
      const error = await getError(async () =>
        assertMechLedgerKeyFits({
          key: 'k'.repeat(MECH_LEDGER_KEY_MAX + 1),
          path: PATH,
          lineName: 'x',
        }),
      );
      expect(error).toBeInstanceOf(ConstraintError);
      expect(error.message).toContain(
        `${PATH}: the line x has a ledger key of 161 chars`,
      );
    });
  });
});
