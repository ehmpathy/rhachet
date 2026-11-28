import type {
  RoleModdedViewRecord,
  RoleModdedViewSources,
} from '@src/domain.objects/RoleModdedViewRecord';

import { getAllRoleViewSources } from './getAllRoleViewSources';

/**
 * .what = the published sources of every kind dir a view owns
 * .why = the render, the undo and the plan each need all kinds; one reader, so no caller can
 *        leave a kind out
 */
export const getAllRoleViewSourcesByKind = (input: {
  roleDir: string;
  record: RoleModdedViewRecord | null;
}): RoleModdedViewSources => ({
  briefs: getAllRoleViewSources({ ...input, kind: 'briefs' }),
  skills: getAllRoleViewSources({ ...input, kind: 'skills' }),
  inits: getAllRoleViewSources({ ...input, kind: 'inits' }),
});
