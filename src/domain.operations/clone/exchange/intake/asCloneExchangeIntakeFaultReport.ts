import { ConstraintError, MalfunctionError } from 'helpful-errors';

/** a helpful-errors message may bake `<emoji> <Class>: ` in front; the report names each once */
const REGEX_MESSAGE_PREFIX = /^(?:\S+ )?[A-Za-z]+Error: /;

/**
 * .what = the stderr text and exit code of a fault that stopped the intake step
 * .why = the glyph and the class come off the error's own constructor, so the header names each once
 *   whatever prefix the message carries
 *
 * .note = a caller's fault is a `ConstraintError` (✋, exit 2); any other is a `MalfunctionError` (💥, exit 1)
 * .note = the dispatcher recasts either as a non-block: an intake fault never blocks a stop
 */
export const asCloneExchangeIntakeFaultReport = (input: {
  error: unknown;
}): { text: string; code: 1 | 2 } => {
  // a value no one threw as an error is a malfunction that names the value
  if (!(input.error instanceof Error))
    return {
      text: `${MalfunctionError.emoji} ${MalfunctionError.name}: ${String(input.error)}\n`,
      code: 1,
    };

  // glyph and class off the one constructor, so a bare Error stays visible as a defect marker
  const ctor = input.error.constructor as { name: string; emoji?: string };
  const detail = input.error.message.replace(REGEX_MESSAGE_PREFIX, '');
  const isCallerFault = input.error instanceof ConstraintError;
  return {
    text: `${ctor.emoji ?? (isCallerFault ? '✋' : '💥')} ${ctor.name}: ${detail}\n`,
    code: isCallerFault ? 2 : 1,
  };
};
