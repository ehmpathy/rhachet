import type { BrainAuthUsage } from '@src/domain.objects/BrainAuthUsage';

/**
 * .what = the json envelope of `rhx brains auth get --output json`
 * .why = the pool rotation (#575) parses this shape, so it is named and snapped in one place
 * .note = never holds a token: each row is the usage domain object, which holds none; each window
 *   carries `capped`, each row its `scopes` (the grove's with `outrankedBy`, a stale copy with
 *   `orphan`) and `tokenLapsesAt`
 * .note = `keyrack: 'absent'` tells an owner with no keyrack from one with no account parked
 */
export const asBrainAuthUsageJson = (input: {
  usages: BrainAuthUsage[];
  keyrack: 'found' | 'absent';
  owner: string | null;
}): {
  owner: string | null;
  keyrack: 'found' | 'absent';
  accounts: BrainAuthUsage[];
} => ({
  owner: input.owner,
  keyrack: input.keyrack,
  accounts: input.usages,
});
