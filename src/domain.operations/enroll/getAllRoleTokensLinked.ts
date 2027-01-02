import { ContextCli } from '@src/domain.objects/ContextCli';
import { getAllLinkedRoleRefs } from '@src/domain.operations/role/getAllLinkedRoleRefs';

/**
 * .what = every role a link names under `.agent/`, each as a pinned `repo/role` token
 * .why = the drop matches a hook author to a link by its pinned token, never its bare slug, so one
 *   repo's role never vouches for another's; the settings drop and the manifest drop read it alike
 */
export const getAllRoleTokensLinked = (input: { repoPath: string }): string[] =>
  getAllLinkedRoleRefs(
    {},
    new ContextCli({ cwd: input.repoPath, gitroot: input.repoPath }),
  ).flatMap((ref) => [`${ref.repo}/${ref.role}`]);
