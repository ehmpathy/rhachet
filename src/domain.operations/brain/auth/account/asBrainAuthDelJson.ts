import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

/**
 * .what = the json envelope of `rhx brains auth del --output json`
 * .why = a caller that parses the del reads one named shape, snapped in one place, as `get`, `set`
 *   and `use` do
 * .note = `forgets` names what the account loses (its keyrack token, its record); `sweeps` names
 *   each stale holder copy removed with it (case=13)
 * .note = never holds a token: a del reads and removes, and prints neither
 */
export const asBrainAuthDelJson = (input: {
  owner: string | null;
  mode: 'plan' | 'apply';
  email: string;
  outcome: 'planned' | 'forgotten' | 'absent';
  forgets: Array<'keyrack' | 'record'>;
  sweeps: BrainAuthScope[];
}): {
  owner: string | null;
  mode: 'plan' | 'apply';
  email: string;
  outcome: 'planned' | 'forgotten' | 'absent';
  forgets: Array<'keyrack' | 'record'>;
  sweeps: BrainAuthScope[];
} => ({
  owner: input.owner,
  mode: input.mode,
  email: input.email,
  outcome: input.outcome,
  forgets: input.forgets,
  sweeps: input.sweeps,
});
