import { ConstraintError } from 'helpful-errors';

/**
 * .what = the most chars of a ledger key either writer keeps
 * .why = the ts and the bash writers cut the key to this length, so a longer key would be written
 *   cut and never match its line, and its line would never trip
 */
export const MECH_LEDGER_KEY_MAX = 160;

/**
 * .what = refuse a line whose ledger key is past the cut both writers make
 * .why = the compile is the one moment a human can rename the line; past it, the key is cut
 *   in the ledger and the line silently never trips
 */
export const assertMechLedgerKeyFits = (input: {
  key: string;
  path: string;
  lineName: string;
}): void => {
  if (input.key.length <= MECH_LEDGER_KEY_MAX) return;
  throw new ConstraintError(
    `${input.path}: the line ${input.lineName} has a ledger key of ${input.key.length} chars, past the ${MECH_LEDGER_KEY_MAX} the ledger keeps`,
    {
      key: input.key,
      hint: `rename the line so its key (<repo>.<role>.<line>) fits in ${MECH_LEDGER_KEY_MAX} chars; a key past it is cut in the ledger and its line never trips`,
    },
  );
};
