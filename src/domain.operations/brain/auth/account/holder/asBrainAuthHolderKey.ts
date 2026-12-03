import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { createHash } from 'node:crypto';

/**
 * .what = the file name a scope's holder is kept under
 * .why = a path or a clone address may hold any character; a hash of it is always a safe name, and
 *   the scope kind stays readable at the head
 * .note = the ref itself is kept inside the holder, so `get` names the scope without the hash
 */
export const asBrainAuthHolderKey = (input: {
  scope: BrainAuthScope;
}): string => {
  if (input.scope.kind === 'grove') return 'grove';
  const digest = createHash('sha256')
    .update(input.scope.ref ?? '')
    .digest('hex')
    .slice(0, 16);
  return `${input.scope.kind}=${digest}`;
};
