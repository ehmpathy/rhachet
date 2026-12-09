import { isCloneTheCaller } from './isCloneTheCaller';

/**
 * .what = who reads an inspected clone's drift readout: the clone itself, or any other
 * .why = `@self` names the reader's own clone, so a readout may offer it bare only to the
 *   clone it inspects; any other reader (a human, a supervisor clone) who pasted it would
 *   compact the wrong clone
 */
export const asCloneBootDriftReader = (input: {
  callerSerial: string | null;
  inspectedSerial: string;
}): 'self' | 'other' =>
  isCloneTheCaller({
    callerSerial: input.callerSerial,
    cloneSerial: input.inspectedSerial,
  })
    ? 'self'
    : 'other';
