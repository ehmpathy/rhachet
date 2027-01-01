import { asErrorClassText } from '@src/utils/asErrorClassText';
import { asTreeBranch } from '@src/utils/asTreeBranch';

import { asEnrolledActorHookSyncRow } from './asEnrolledActorHookSyncRow';
import { asHookFaultFieldLines } from './asHookFaultFieldLines';
import { asHookSyncRowLines } from './asHookSyncRowLines';

/**
 * .what = the whole `🧢 apply hooks to enrolled actors` block: the header, one branch per actor,
 *   and beneath a faulted one the fault's hint
 * .why = one pure owner of the block's shape, so every variant (a change, a fault) is pinned
 *   by a snapshot (rule.forbid.snapshot-visual-blemishes)
 *
 * .note = no actor → no block; the caller prints naught
 * .note = each `claudeMdExcludes` entry the derivation dropped hangs beneath its actor, so a
 *   cleanup of a committed file (a per-machine home path) is never silent
 * .note = each role whose hooks stayed as they were hangs there too, with what its error names
 */
export const asEnrolledActorsHookSyncLines = (input: {
  actors: {
    actorExid: string;
    outcome: { changes: string } | { error: unknown };
    upgrades: { excludes: { dropped: string[] } };
    faults: { source: string; error: Error }[];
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

      // each dropped exclude, each fault of a role, then the actor's own fix, hang beneath the actor
      // .note = the derivation drops only absolute entries, so one tail fits every drop
      const heads = [
        ...actor.upgrades.excludes.dropped.flatMap((pattern) => [
          {
            head: `claudeMdExcludes dropped ${pattern} — an absolute path; the excludes keep only portable globs`,
            leaves: [],
          },
        ]),
        ...actor.faults.flatMap(({ source, error }) => [
          {
            head: `✗ ${source}`,
            leaves: [
              asErrorClassText({ error }),
              ...asHookFaultFieldLines({ error }),
            ],
          },
        ]),
        ...(actor.hint ? [{ head: `hint = ${actor.hint}`, leaves: [] }] : []),
      ];
      return [
        `   ${branch} ${asEnrolledActorHookSyncRow({ actorExid: actor.actorExid, outcome: actor.outcome })}`,
        ...asHookSyncRowLines({ rows: heads, indent: `   ${stem}` }),
      ];
    }),
  ];
};
