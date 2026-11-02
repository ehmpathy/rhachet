import type { RoleSlug } from '@src/domain.objects/RoleSlug';

/**
 * .what = the init report block for the repo actor record: what it holds, and each role the
 *         converge dropped — a lens beside the `rhx init +<slug>` that restores it
 * .why = no lens stops to boot in silence; the human sees the change and the one command to
 *        undo it
 *
 * .note = null when the record was found unchanged and dropped naught, so a routine init
 *         stays quiet
 */
export const asRepoActorRecordReportLines = (input: {
  roles: RoleSlug[];
  effect: 'CREATED' | 'RESEEDED' | 'UPDATED' | 'FOUND';
  dropped: { slug: RoleSlug; cause: 'lens' | 'absent' }[];
}): string[] | null => {
  if (input.effect === 'FOUND' && input.dropped.length === 0) return null;

  const verb = {
    CREATED: 'recorded',
    RESEEDED: 'upgraded',
    UPDATED: 'updated',
    FOUND: 'found',
  }[input.effect];
  const lenses = input.dropped.filter((one) => one.cause === 'lens');
  const absents = input.dropped.filter((one) => one.cause === 'absent');

  // each subtree is a block of lines; the last block closes the tree
  const blocks: string[][] = [
    [
      `${verb} — ${input.roles.length} ${input.roles.length === 1 ? 'role' : 'roles'}`,
    ],
    ...(lenses.length > 0
      ? [
          [
            'these .this roles no longer boot by default',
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
