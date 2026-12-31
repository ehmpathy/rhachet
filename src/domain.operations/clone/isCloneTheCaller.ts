/**
 * .what = whether a clone is the one the caller's process runs in
 * .why = the say clamp and the drift readout both ask it; one owner keeps the two answers
 *   equal, so a self-say and a self readout never disagree about who the caller is
 *
 * .note = an absent caller serial means no clone runs the caller, so no clone is it
 */
export const isCloneTheCaller = (input: {
  /** the serial of the clone the caller's process runs in (`getCloneSerialOfCaller`), or null */
  callerSerial: string | null;

  /** the serial of the clone in question */
  cloneSerial: string;
}): boolean =>
  input.callerSerial !== null && input.callerSerial === input.cloneSerial;
