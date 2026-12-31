import type { RoleLinkRefAtFocus } from '@src/domain.objects/RoleLinkRefAtFocus';

import { assertRoleBootsFreeOfCacheBoundary } from './assertRoleBootsFreeOfCacheBoundary';
import type { RoleBootSkipped } from './BrainDirBootRender';
import { getOneRoleBootContent } from './getOneRoleBootContent';

/**
 * .what = one role's boot, or what its render threw
 * .why = a brain that won't boot can't mend the role that broke it, so one role costs no other (F142)
 *
 * .note = each error is taken, a defect of ours too: it is told with its class, and the brain still boots
 */
export const getOneRoleBootOrSkipped = async (input: {
  ref: RoleLinkRefAtFocus;
  repoPath: string;
}): Promise<
  | ({ ref: RoleLinkRefAtFocus } & Awaited<
      ReturnType<typeof getOneRoleBootContent>
    >)
  | RoleBootSkipped
> => {
  const { ref } = input;
  try {
    const content = await getOneRoleBootContent({
      slugRepo: ref.repo,
      slugRole: ref.role,
      subjects: ref.subjects,
      cwd: input.repoPath,
    });
    assertRoleBootsFreeOfCacheBoundary({
      roles: [{ ref, body: content.body }],
    });
    return { ref, ...content };
  } catch (error) {
    return {
      ref: { repo: ref.repo, role: ref.role },
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
};
