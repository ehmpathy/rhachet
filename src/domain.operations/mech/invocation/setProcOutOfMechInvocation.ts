import {
  type ProcOutOfCgroup,
  setProcOutOfCgroup,
} from '@src/infra/cgroup/setProcOutOfCgroup';

/**
 * .what = move this very process out of whatever invocation it was started in, into a node of its own
 * .why = a keyrack daemon and a clone are no part of the skill that woke them, so neither may be ended, or
 *   counted, with it (`[i010]`)
 *
 * .note = an invocation is below `rhachet`, or below `rhachet.slice` where a role of its worktree has a keeper:
 *   `asMechNodesOfTree`. one place alone names the two, so neither is left out by one who asks
 */
export const setProcOutOfMechInvocation = (input: {
  into: 'rhachet.keyrack' | 'rhachet.clones';
}): ProcOutOfCgroup =>
  setProcOutOfCgroup({ under: ['rhachet', 'rhachet.slice'], into: input.into });
