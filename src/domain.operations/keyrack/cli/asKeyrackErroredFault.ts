import { ConstraintError } from 'helpful-errors';

/**
 * .what = name who fixes an errored key: the caller (a constraint) or the system (a malfunction)
 * .why = one classifier for both readers of an errored key — the exit code and the row's glyph —
 *        so a row can never wear 💥 while the process exits 2 for the same cause
 *
 * .note = only a ConstraintError is caller-fixable; a MalfunctionError, a bare Error, or an
 *         unclassed cause is the system's to fix, so the doubt resolves to `malfunction`
 */
export const asKeyrackErroredFault = (input: {
  cause: unknown;
}): 'constraint' | 'malfunction' =>
  input.cause instanceof ConstraintError ? 'constraint' : 'malfunction';
