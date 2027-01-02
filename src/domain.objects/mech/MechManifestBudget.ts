import type { MechBudget } from './MechBudget';

/**
 * .what = a budget as an author writes it: the keys of MechBudget, each of which may be left out
 * .why = an author sets the two or three keys that matter to one skill, and no more
 */
export interface MechManifestBudget {
  time?: Partial<MechBudget['time']>;
  iron?: {
    cpu?: Partial<MechBudget['iron']['cpu']>;
    ram?: Partial<MechBudget['iron']['ram']>;
    disk?: Partial<MechBudget['iron']['disk']>;
  };
  proc?: Partial<MechBudget['proc']>;
  reason?: string;
}

/**
 * .what = a budget over all mechs, as an author writes it: a key with no layer in front is the maximum
 *
 * .note = the parser puts each bare key under `per.maximum` as it reads, so no other part knows of
 *   the short form
 */
export type MechManifestBudgetLayers = MechManifestBudget & {
  sum?: MechManifestBudget;
  per?: {
    default?: MechManifestBudget;
    maximum?: MechManifestBudget;
  };
};
