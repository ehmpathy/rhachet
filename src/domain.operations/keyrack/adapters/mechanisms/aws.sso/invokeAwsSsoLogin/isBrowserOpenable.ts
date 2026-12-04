import { computeIsBrowserOpenable } from './computeIsBrowserOpenable';
import { isCommandOnPath } from './isCommandOnPath';

/**
 * .what = decide whether a browser can open on this box, from the live process env
 * .why = the call-time form of computeIsBrowserOpenable
 */
export const isBrowserOpenable = (): boolean =>
  computeIsBrowserOpenable({
    platform: process.platform,
    env: process.env,
    commandsOnPath: {
      has: (command) => isCommandOnPath({ command }),
    },
  });
