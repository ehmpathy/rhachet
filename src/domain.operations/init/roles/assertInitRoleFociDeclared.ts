import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleBootSpec } from '@src/domain.objects/RoleBootSpec';
import type { RoleDelta } from '@src/domain.objects/RoleDelta';
import { assertRoleFocusDeclared } from '@src/domain.operations/boot/assertRoleFocusDeclared';
import { getAllLinkedRoleRefs } from '@src/domain.operations/role/getAllLinkedRoleRefs';
import { getAllRoleBootSpecsReadable } from '@src/domain.operations/role/getAllRoleBootSpecsReadable';
import { parseRoleBootYaml } from '@src/domain.operations/role/parseRoleBootYaml';
import { readOneBootSpecFile } from '@src/domain.operations/role/readOneBootSpecFile';
import { getAllRoleFociOfDeltas } from '@src/domain.operations/roles/focus/getAllRoleFociOfDeltas';
import { isRoleLinkRefOfRole } from '@src/domain.operations/roles/isRoleLinkRefOfRole';
import { isRoleSpecifierMatch } from '@src/domain.operations/roles/isRoleSpecifierMatch';
import { isCodeDefectError } from '@src/utils/isCodeDefectError';

import { getAllRoleFociOfPrepareRhachet } from '../prep/getAllRoleFociOfPrepareRhachet';
import { getRolesFoundFromSlugs } from './link/getRolesFoundFromSlugs';

/**
 * .what = refuses any focus an `rhx init --roles` delta names that its role does not declare
 * .why = init writes the brain dir layout, links roles, records the ambient foci and patches
 *        `prepare:rhachet`. a typo in a focus must halt before the first of those, so the repo
 *        is left as it was found
 *
 * .note = a role already linked reads its linked spec; a role this init will link for the
 *         first time reads the spec its package manifest declares, so no link precedes the check
 * .note = only the foci this delta names are checked here; a focus recorded by an earlier init
 *         was checked then, and the render checks every focus again
 * .note = a focus that `prepare:rhachet` names is spared, though its role declares it no more: a new release
 *         of the role dropped it, and that stops no install (`rule.forbid.blocks-on-enrollment`). the render
 *         leaves the role out of the boot, and names it with its fix. so too for a role whose spec can't be read
 */
export const assertInitRoleFociDeclared = async (
  input: { deltas: RoleDelta[] },
  context: ContextCli,
): Promise<void> => {
  // the focused entries this delta names; a whole role needs no check
  const focused = getAllRoleFociOfDeltas({ deltas: input.deltas });
  if (focused.length === 0) return;

  // read each focused role's spec, from its link if held, else from its package manifest
  const refsLinked = getAllLinkedRoleRefs({}, context);
  const fociReplayed = getAllRoleFociOfPrepareRhachet({}, context);
  for (const entry of focused) {
    // a bare slug that two repos share names both roles, so the focus must hold on each
    const refsOfRole = refsLinked.filter((ref) =>
      isRoleLinkRefOfRole({ ref, role: entry.role }),
    );
    const configs =
      refsOfRole.length > 0
        ? getAllRoleBootSpecsReadable({
            refs: refsOfRole,
            repoPath: context.gitroot,
          }).flatMap(({ config }) => [config])
        : await getAllRoleBootSpecsOfPackage(
            { specifier: entry.role },
            context,
          );
    // a subject the replay names was typed long ago; only one typed just now can be a typo
    const subjectsTyped = entry.subjects.filter(
      (subject) =>
        !fociReplayed.some(
          (replayed) =>
            replayed.subject === subject &&
            isRoleSpecifierMatch({ left: replayed.role, right: entry.role }),
        ),
    );
    for (const config of configs)
      assertRoleFocusDeclared({
        slugRole: entry.role,
        subjects: subjectsTyped,
        config,
        focusFrom: 'typed',
      });
  }
};

/**
 * .what = the boot spec that a role's package declares, null where it declares none; and none at all where that
 *         package, or its spec, can't be read
 * .why = a role not yet linked has no spec under `.agent/`; its package already names one
 */
const getAllRoleBootSpecsOfPackage = async (
  input: { specifier: string },
  context: ContextCli,
): Promise<(RoleBootSpec | null)[]> => {
  const { found } = await getRolesFoundFromSlugs(
    { slugs: [input.specifier] },
    context,
  );
  return found.slice(0, 1).flatMap(({ role }) => {
    const pathToSpec = role.boot?.uri ?? null;
    if (pathToSpec === null) return [null];
    try {
      return [
        parseRoleBootYaml({
          content: readOneBootSpecFile({ pathToSpec }),
          path: pathToSpec,
        }),
      ];
    } catch (error) {
      // the link and the boot that follow name this fault, with its fix
      if (!(error instanceof Error) || isCodeDefectError({ error }))
        throw error;
      return [];
    }
  });
};
