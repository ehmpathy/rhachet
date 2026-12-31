import type {
  MechManifestBudget,
  MechManifestBudgetLayers,
} from './MechManifestBudget';

/**
 * .what = the repo's `.agent/budget.mech.yml`, as someone wrote it
 * .why = a repo says what all its mechs may use together, and what each trigg may cost it
 */
export interface RepoMechManifest {
  budget?: MechManifestBudgetLayers;
  triggs?: {
    hook?: RepoMechManifestTrigg[];
    cron?: RepoMechManifestTrigg[];
    sock?: RepoMechManifestTrigg[];
  };
}

/**
 * .what = a repo's word on one trigg: a cap over each invocation on it, or a ban
 *
 * .note = `source` is the address alone, `hook://brain.onTalk`; never a command with flags
 * .note = `budget` is one more maximum, of the keys an entry may set
 * .note = `forbid` reads as if no role declared an entry there
 */
export type RepoMechManifestTrigg = {
  source: string;
} & (
  | {
      budget: MechManifestBudget;
      forbid?: never;
    }
  | {
      forbid: {
        reason: string;
      };
      budget?: never;
    }
);
