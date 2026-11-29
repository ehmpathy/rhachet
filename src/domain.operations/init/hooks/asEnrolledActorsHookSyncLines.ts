import { asErrorClassText } from '@src/utils/asErrorClassText';
import { asTreeBranch } from '@src/utils/asTreeBranch';

import { asEnrolledActorHookSyncRow } from './asEnrolledActorHookSyncRow';

/**
 * .what = the leaf that says what happened to a faulted or skipped actor: `error = <class>:
 *   <message>` or `skipped = <reason>`; none for a change
 * .why = the row holds the actor alone, so its detail is a subbranch, never a `:` on the row
 *   (rule.forbid.colons-in-stdout)
 */
const asOutcomeLeaves = (input: {
  outcome: { changes: string } | { error: Error } | { skipped: string };
}): { key: string; value: string }[] => {
  if ('error' in input.outcome)
    return [
      { key: 'error', value: asErrorClassText({ error: input.outcome.error }) },
    ];
  if ('skipped' in input.outcome)
    return [{ key: 'skipped', value: input.outcome.skipped }];
  return [];
};

/**
 * .what = the whole `🧢 apply hooks to enrolled actors` block: the header, one row per actor,
 *   and beneath a faulted row its details: the actor's roles, the fault's path, the fix
 * .why = one pure owner of the block's shape, so every variant (a change, a fault, a skip) is
 *   pinned by a snapshot (rule.forbid.snapshot-visual-blemishes)
 *
 * .note = no actor → no block; the caller prints naught
 * .note = each `claudeMdExcludes` entry the derivation dropped hangs beneath its actor row, so a
 *   cleanup of a committed file (a per-machine home path) is never silent
 * .note = each detail arrives as a `{ key, value }` pair and is formatted here as a
 *   `key = value` subbranch, never `key: value` (rule.forbid.colons-in-stdout); the caller
 *   cannot pick the separator, so every recomposition holds the shape
 */
export const asEnrolledActorsHookSyncLines = (input: {
  actors: {
    actorExid: string;
    outcome: { changes: string } | { error: Error } | { skipped: string };
    upgrades: { excludes: { dropped: string[] } };
    details: { key: string; value: string }[];
  }[];
}): string[] => {
  if (input.actors.length === 0) return [];
  return [
    '🧢 apply hooks to enrolled actors...',
    ...input.actors.flatMap((actor, actorIndex) => {
      const { branch, stem } = asTreeBranch({
        index: actorIndex,
        count: input.actors.length,
      });

      // what went wrong leads the leaves, then each dropped exclude, then the caller's details
      // .note = the derivation drops only absolute entries, so one tail fits every drop
      const leaves = [
        ...asOutcomeLeaves({ outcome: actor.outcome }).map(
          (detail) => `${detail.key} = ${detail.value}`,
        ),
        ...actor.upgrades.excludes.dropped.map(
          (pattern) =>
            `claudeMdExcludes dropped ${pattern} — an absolute path; the excludes keep only portable globs`,
        ),
        ...actor.details.map((detail) => `${detail.key} = ${detail.value}`),
      ];
      return [
        `   ${branch} ${asEnrolledActorHookSyncRow({ actorExid: actor.actorExid, outcome: actor.outcome })}`,
        ...leaves.map((leaf, leafIndex) => {
          const { branch: leafBranch } = asTreeBranch({
            index: leafIndex,
            count: leaves.length,
          });
          return `   ${stem}${leafBranch} ${leaf}`;
        }),
      ];
    }),
  ];
};
