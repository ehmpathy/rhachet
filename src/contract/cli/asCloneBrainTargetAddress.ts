import { ConstraintError } from 'helpful-errors';

/**
 * .what = the clone address a `clone brain` verb acts on: `--clone`, else the caller's own clone
 * .why = a seat owner pins its own seat from inside it with no address to type; from a
 *   plain shell there is no self, so the verb must say to name one
 */
export const asCloneBrainTargetAddress = (input: {
  cloneFlag: string | null;
  callerSerial: string | null;
  usage: string;
}): string => {
  if (input.cloneFlag !== null) return input.cloneFlag;
  if (input.callerSerial !== null) return `@:${input.callerSerial}`;
  throw new ConstraintError(
    'no clone named, and this shell is not inside one',
    { hint: `name the clone: ${input.usage}` },
  );
};
