import { asErrorClassText } from '@src/utils/asErrorClassText';

/**
 * .what = one hook discovery fault as a tree branch, its continuation lines nested under it
 * .why = a load fault's message can span lines (node's `Require stack:` and its paths); left at
 *        column 0 they break the tree the report draws
 */
export const asHookDiscoveryErrorLines = (input: {
  repoSlug: string;
  roleSlug: string;
  phase: string;
  error: unknown;
}): string =>
  `   └─ ${input.repoSlug}/${input.roleSlug} [${input.phase}]: ${asErrorClassText({ error: input.error })}`
    .split('\n')
    .join('\n      ');
