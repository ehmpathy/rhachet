import { REPO_THIS_BUDGET_HOOK_ARGS } from '@src/domain.operations/brains/asRepoThisSweepCarrierRole';

/**
 * .what = whether a hook is the framework-owned stop sweep of the repo
 * .why = an actor narrow keeps a hook by its author's role, and the sweep's author is the `.this`
 *        carrier role, which a clone may not enroll, and which the ambient set may leave out. the
 *        sweep is the repo's, so the drop keeps it for every actor, whoever carries it and whatever
 *        arms it (a budget or a mod). the spawn check still reads an un-armed sweep as a leak, until
 *        #988 mends that check
 *
 * .note = matched by the sweep's args, never its full command, so a bin prefix an adapter sets
 *   does not hide it; and by a `.this` author, so a role that declares the same command by hand
 *   is narrowed as its own
 */
export const isHookOfRepoSweep = (input: {
  author: string;
  command: string;
}): boolean =>
  input.author.split('/').includes('repo=.this') &&
  input.command.includes(REPO_THIS_BUDGET_HOOK_ARGS);
