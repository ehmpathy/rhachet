import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleDelta } from '@src/domain.objects/RoleDelta';
import { asRoleSlugsOfSpecDefects } from '@src/domain.operations/boot/asRoleSlugsOfSpecDefects';
import { getAllRoleSpecDefectsOfRefs } from '@src/domain.operations/boot/getAllRoleSpecDefectsOfRefs';
import { getAllRolesAtFocusAlwaysShed } from '@src/domain.operations/boot/getAllRolesAtFocusAlwaysShed';
import { getAllRolesAtFocusUndeclared } from '@src/domain.operations/boot/getAllRolesAtFocusUndeclared';
import { getAllLinkedRoleRefs } from '@src/domain.operations/role/getAllLinkedRoleRefs';
import { getRoleDeltasOfKind } from '@src/domain.operations/roles/deltas/getRoleDeltasOfKind';
import { asRepoAmbientRoleFocusChanges } from '@src/domain.operations/roles/focus/ambient/asRepoAmbientRoleFocusChanges';
import { setRepoAmbientRoleFoci } from '@src/domain.operations/roles/focus/ambient/setRepoAmbientRoleFoci';
import { asRoleFocusReceiptLines } from '@src/domain.operations/roles/focus/asRoleFocusReceiptLines';
import { asRoleRefsAtFocus } from '@src/domain.operations/roles/focus/asRoleRefsAtFocus';

import { asRoleSlugsOfRefs } from '../boots/asRoleSlugsOfRefs';

/**
 * .what = record an `rhx init --roles` delta's foci, and the receipt lines that name what changed
 * .why = a link carries no focus, so init records it beside the repo actor; the receipt names
 *        each focus the delta narrowed, moved, or widened, and each `always` a focus shed, so
 *        no change is silent
 *
 * .note = runs after the links; every focus was refused or admitted before the first write
 *         (`assertInitRoleFociDeclared`)
 * .note = `rolesLinkedBefore` names the roles held before this init, so a role it links for
 *         the first time reads as an addition, never a focus change
 */
export const setInitRoleFoci = async (
  input: { deltas: RoleDelta[]; rolesLinkedBefore: string[] },
  context: ContextCli,
): Promise<{ lines: string[] }> => {
  // record the foci beside the repo actor
  const recorded = await setRepoAmbientRoleFoci({
    repoPath: context.gitroot,
    deltas: input.deltas,
  });

  // name each focus change, and each `always` a focus shed
  const refsLinkedAfter = getAllLinkedRoleRefs({}, context);
  const refsAtFocus = {
    refs: asRoleRefsAtFocus({ refs: refsLinkedAfter, foci: recorded.foci }),
    repoPath: context.gitroot,
  };
  const lines = asRoleFocusReceiptLines({
    changes: asRepoAmbientRoleFocusChanges({
      rolesLinkedBefore: input.rolesLinkedBefore,
      rolesLinkedAfter: asRoleSlugsOfRefs({ refs: refsLinkedAfter }),
      fociPrior: recorded.fociPrior,
      foci: recorded.foci,
      additions: getRoleDeltasOfKind({
        deltas: input.deltas,
        kind: 'addition',
      }),
    }),
    alwaysShed: getAllRolesAtFocusAlwaysShed(refsAtFocus),

    // a replay may name a subject that its role declares no more: the render leaves that role out, and its
    //   receipt, which follows, has the fix
    rolesLeftOut: getAllRolesAtFocusUndeclared(refsAtFocus),

    // a role whose spec will not parse boots refs-only, so its focus reads as not yet in effect;
    //   the rerender receipt that follows names the spec and its fix
    rolesAwaitRepair: asRoleSlugsOfSpecDefects({
      defects: getAllRoleSpecDefectsOfRefs({
        refs: refsLinkedAfter,
        repoPath: context.gitroot,
      }),
    }),
  });
  return { lines };
};
