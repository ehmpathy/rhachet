import type { ContextCli } from '@src/domain.objects/ContextCli';
import { asRoleLinkFaultLines } from '@src/domain.operations/invoke/link/asRoleLinkFaultLines';
import { asRoleModViewsChangedReadout } from '@src/domain.operations/mods/asRoleModViewsChangedReadout';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { setLinkedRolesLinkedAnew } from './setLinkedRolesLinkedAnew';

/**
 * .what = the links of the roles here, put in step with their packages, and what that did, told
 * .why = the first step of every init and of an upgrade: each reader after it reads what is installed (F252)
 *
 * .note = every link in step already → not a word
 */
export const syncAndReportLinkedRolesAnew = async (
  _input: Record<string, never>,
  context: ContextCli,
): Promise<void> => {
  const { changed, faults, views } = await setLinkedRolesLinkedAnew(
    {},
    context,
  );

  // each role whose links changed, on stdout
  if (changed.length > 0) {
    console.log('📚 roles linked anew, to the packages installed now');
    for (const line of asTreeNodeLines({
      nodes: changed.flatMap(({ repo, role }) => [`${repo}/${role}`]),
      indent: '   ',
    }))
      console.log(line);
    console.log('');
  }

  // each modded view that was built anew with them
  const linesViews = asRoleModViewsChangedReadout({
    roles: views.changed,
    reverted: views.reverted,
    skipped: [],
    unplaced: [],
  });
  for (const line of linesViews) console.log(line);
  if (linesViews.length > 0) console.log('');

  // each role left as it was, on stderr
  for (const line of asRoleLinkFaultLines({
    faults: faults.flatMap((fault) => [{ ...fault, step: 'link' as const }]),
  }))
    console.error(line);
};
