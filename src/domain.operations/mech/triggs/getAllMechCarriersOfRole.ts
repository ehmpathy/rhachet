import type { MechTriggsView } from '@src/domain.objects/mech/MechTriggsView';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';

/**
 * .what = who carries a role here, by a look: the worktree, and which clones alive
 * .why = a cron and a sock run for as long as someone here has their role, whoever that is (F192)
 *
 * .note = `tree` is `unread` where the file that says so can't be read, which is no word that it doesn't
 */
export const getAllMechCarriersOfRole = (input: {
  role: RoleLinkRef;
  view: Pick<MechTriggsView, 'tree' | 'clones'>;
}): { tree: 'carries' | 'not' | 'unread'; clones: string[] } => {
  const { role, view } = input;
  const isAmong = (roles: RoleLinkRef[]): boolean =>
    roles.some((one) => one.repo === role.repo && one.role === role.role);
  return {
    tree: !view.tree ? 'unread' : isAmong(view.tree) ? 'carries' : 'not',
    clones: view.clones.flatMap(({ serial, roles }) =>
      isAmong(roles) ? [serial] : [],
    ),
  };
};
