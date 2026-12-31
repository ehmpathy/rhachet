import type { IsoTimeStamp } from 'iso-time';

import type { ContextCli } from '@src/domain.objects/ContextCli';

/**
 * .what = where a sock's wake, its sender, and its verbs are at work
 */
export interface ContextMechSock {
  cli: ContextCli;
  places: {
    tree: { tree: string; tree8: string };

    /** null on a box with no runtime dir */
    runtime: string | null;
  };

  /** asked more than once: an invocation may take hours */
  getNow: () => IsoTimeStamp;
}
