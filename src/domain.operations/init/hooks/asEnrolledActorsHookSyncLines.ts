import { asTreeBranch } from '@src/utils/asTreeBranch';

import { asEnrolledActorHookSyncRow } from './asEnrolledActorHookSyncRow';

/**
 * .what = the whole `🧢 apply hooks to enrolled actors` block: the header, one row per actor,
 *   and beneath a faulted row the fault's hint
 * .why = one pure owner of the block's shape, so every variant (a change, a fault) is pinned
 *   by a snapshot (rule.forbid.snapshot-visual-blemishes)
 *
 * .note = no actor → no block; the caller prints naught
 * .note = each `claudeMdExcludes` entry the derivation dropped hangs beneath its actor row, so a
 *   cleanup of a committed file (a per-machine home path) is never silent
 */
export const asEnrolledActorsHookSyncLines = (input: {
  actors: {
    actorExid: string;
    outcome: { changes: string } | { error: unknown };
    upgrades: { excludes: { dropped: string[] } };
    hint: string | null;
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

      // the tally or the fault, each dropped exclude, then the fault's fix, hang beneath the actor
      // .note = the derivation drops only absolute entries, so one tail fits every drop
      const { label, detail } = asEnrolledActorHookSyncRow({
        actorExid: actor.actorExid,
        outcome: actor.outcome,
      });
      const heads = [
        ...(detail ? [detail] : []),
        ...actor.upgrades.excludes.dropped.map(
          (pattern) =>
            `claudeMdExcludes dropped ${pattern} — an absolute path; the excludes keep only portable globs`,
        ),
        ...(actor.hint ? [`hint = ${actor.hint}`] : []),
      ];
      return [
        `   ${branch} ${label}`,
        ...heads.flatMap((head, headIndex) => {
          const { branch: headBranch, stem: headStem } = asTreeBranch({
            index: headIndex,
            count: heads.length,
          });

          // a multi-line fault nests whole under its own leaf
          const [headFirst, ...headRest] = head.split('\n');
          return [
            `   ${stem}${headBranch} ${headFirst}`,
            ...headRest.map((line) => `   ${stem}${headStem}${line}`),
          ];
        }),
      ];
    }),
  ];
};
