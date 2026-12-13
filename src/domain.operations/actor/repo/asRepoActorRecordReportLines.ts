import type { RoleSlug } from '@src/domain.objects/RoleSlug';

/**
 * .what = the init report block for the repo actor record: what it has, each role a delta
 *         added or removed, each delta that changed naught, each role the converge dropped,
 *         and the file to commit
 * .why = no change to the ambient set lands in silence: the human sees what moved, the one
 *        command to undo a drop, and the record a fresh clone needs
 *
 * .note = null when the record was found unchanged, dropped naught, every delta moved naught,
 *         and git tracks it — so a routine init stays quiet
 * .note = a record git ignores is named on every init, with the rule, since a clone never gets it
 */
export const asRepoActorRecordReportLines = (input: {
  roles: RoleSlug[];
  effect: 'CREATED' | 'RESEEDED' | 'UPDATED' | 'FOUND';
  dropped: { slug: RoleSlug; cause: 'lens' | 'absent' }[];
  added: RoleSlug[];
  removed: RoleSlug[];
  unmoved: { slug: RoleSlug; cause: 'ambient' | 'not-ambient' }[];
  recordPath: string;
  ignoredBy: string | null;
}): string[] | null => {
  const isWritten = input.effect !== 'FOUND';
  const isQuiet =
    !isWritten &&
    input.dropped.length === 0 &&
    input.unmoved.length === 0 &&
    input.ignoredBy === null;
  if (isQuiet) return null;

  const verb = {
    CREATED: 'recorded',
    RESEEDED: 'upgraded',
    UPDATED: 'updated',
    FOUND: 'found',
  }[input.effect];
  const lenses = input.dropped.filter((one) => one.cause === 'lens');
  const absents = input.dropped.filter((one) => one.cause === 'absent');
  const ambients = input.unmoved.filter((one) => one.cause === 'ambient');
  const notAmbients = input.unmoved.filter(
    (one) => one.cause === 'not-ambient',
  );

  // each subtree is a block of lines; the last block closes the tree
  const blocks: string[][] = [
    [
      `${verb} — ${input.roles.length} ${input.roles.length === 1 ? 'role' : 'roles'}`,
    ],
    ...asListBlock({ head: 'added', slugs: input.added }),
    ...asListBlock({ head: 'removed', slugs: input.removed }),
    ...asListBlock({
      head: 'already ambient, so naught changed',
      slugs: ambients.map((one) => one.slug),
    }),
    ...asListBlock({
      head: 'not ambient, so naught changed',
      slugs: notAmbients.map((one) => one.slug),
    }),
    ...(lenses.length > 0
      ? [
          [
            'these .this roles are no longer ambient',
            ...asLeafLines({
              leaves: lenses.map((one) => ({
                label: one.slug,
                detail: `rhx init +${one.slug}`,
              })),
            }),
          ],
        ]
      : []),
    ...(absents.length > 0
      ? [
          [
            'these roles were dropped — no .this dir or installed package holds them',
            ...asLeafLines({
              leaves: absents.map((one) => ({ label: one.slug, detail: null })),
            }),
          ],
        ]
      : []),
    ...asCommitBlock({
      isWritten,
      recordPath: input.recordPath,
      ignoredBy: input.ignoredBy,
    }),
  ];

  return [
    '🎭 repo actor',
    ...blocks.flatMap((block, index) => {
      const isLast = index === blocks.length - 1;
      const [head, ...rest] = block;
      return [
        `   ${isLast ? '└─' : '├─'} ${head}`,
        ...rest.map((line) => `   ${isLast ? '   ' : '│  '}${line}`),
      ];
    }),
  ];
};

/**
 * .what = a subtree of role slugs under a head, or no block when the list is empty
 */
const asListBlock = (input: { head: string; slugs: RoleSlug[] }): string[][] =>
  input.slugs.length === 0
    ? []
    : [
        [
          input.head,
          ...asLeafLines({
            leaves: input.slugs.map((slug) => ({ label: slug, detail: null })),
          }),
        ],
      ];

/**
 * .what = the closer: the record to commit, or the gitignore rule that keeps it out of git
 * .note = a record git tracks and init did not write needs no line
 */
const asCommitBlock = (input: {
  isWritten: boolean;
  recordPath: string;
  ignoredBy: string | null;
}): string[][] => {
  if (input.ignoredBy !== null)
    return [
      [
        'git ignores this record, so a fresh clone never gets it',
        `├─ rule = ${input.ignoredBy}`,
        '└─ fix = drop or narrow that rule; .agent/.actors/.gitignore already ignores all of .agent/.actors but the record',
      ],
    ];
  if (input.isWritten) return [[`commit ${input.recordPath}`]];
  return [];
};

/**
 * .what = the leaf lines under a subtree head, each with an optional detail beneath
 */
const asLeafLines = (input: {
  leaves: { label: string; detail: string | null }[];
}): string[] =>
  input.leaves.flatMap((leaf, index) => {
    const isLast = index === input.leaves.length - 1;
    return [
      `${isLast ? '└─' : '├─'} ${leaf.label}`,
      ...(leaf.detail === null
        ? []
        : [`${isLast ? '   ' : '│  '}└─ ${leaf.detail}`]),
    ];
  });
