import type { MechBoxRef } from './MechBoxRef';

/**
 * .what = whether an engine is here, and whether what it starts can be put in a box
 *
 * .note = `absent`: not on this host. `mute`: here, and gave no answer in time. `unboxable`: what it starts
 *   lands where no box of ours can be, as where it runs as root
 */
export type MechKeeperEngineReach = 'absent' | 'mute' | 'boxable' | 'unboxable';

/**
 * .what = what an engine has, as a person would look for it there
 */
export interface MechKeeperEngineKept {
  /** the box it names; null where it names none */
  box: MechBoxRef | null;

  /** the engine's own word for it: `container`. our text has it from here, and from nowhere else */
  noun: string;
  name: string;

  /** the command that ends it, whole */
  cure: string;
}

/**
 * .what = what stands in for an engine as one keeper's invocation runs
 */
export interface MechKeeperEngineStandIn {
  /** what the invocation's env gets, so that its calls come by here */
  env: Record<string, string>;

  /** what those calls named, and that runs outside the box: up before, or started some other way (F398) */
  getAllOutsideBox: () => Promise<MechKeeperEngineKept[]>;

  /** no call comes by any more */
  close: () => Promise<void>;
}

/**
 * .what = a program that starts a process on a skill's behalf, outside that skill's own tree
 * .why = what it starts would be on no budget. so each one there is answers the same few questions, and the
 *   core names none of them (F351)
 */
export interface MechKeeperEngine {
  /** its name, as a person says it: `docker` */
  slug: string;
  getOneReach: () => Promise<MechKeeperEngineReach>;

  /** have all that is started by way of it land in that box; asked only where it is `boxable` */
  genStandIn: (input: { box: MechBoxRef }) => Promise<MechKeeperEngineStandIn>;

  /** what it still has that names one of these boxes, up or not; null where it gave no answer */
  getAllKeptOfBoxes: (input: {
    boxes: MechBoxRef[];
  }) => Promise<MechKeeperEngineKept[] | null>;
}
