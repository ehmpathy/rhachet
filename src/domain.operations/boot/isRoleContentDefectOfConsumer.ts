import type { RoleContentDefect } from '@src/domain.objects/RoleContentDefect';
import { asRepoSlugKind } from '@src/domain.operations/role/asRepoSlugKind';

/**
 * .what = the dir every mod file lives under, relative to the repo root
 * .why = a defect whose file sits here is in a file this repo wrote, whatever role it mods
 */
const PREFIX_MODS_DIR = '.agent/repo=.mods/';

/**
 * .what = whether a content defect is the consumer's to repair: it sits in a `.this` role, or in
 *         a file a mod under `.agent/repo=.mods` supplies
 * .why = a consumer is held at the stop until it repairs its own file; a supplier's file is the
 *        supplier's sin, caught at its publish, never pestered on a consumer who cannot repair it
 *        (`rule.forbid.consumers-who-suffer-for-supplier-sins`)
 *
 * .note = a mod file's path is its source under `.agent/repo=.mods`, never its view path
 *   (`getAllRoleContentDefectsAtSource`), so the path alone tells which repo wrote it
 */
export const isRoleContentDefectOfConsumer = (input: {
  defect: RoleContentDefect;
}): boolean =>
  asRepoSlugKind({ slug: input.defect.ref.repo }) !== 'package' ||
  input.defect.pathToFile.startsWith(PREFIX_MODS_DIR);
