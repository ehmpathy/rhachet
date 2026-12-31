import type { RoleTriggFound } from './getAllRoleTriggsOfRepo';

/**
 * .what = a trigg, in the words a list has for it: for which events, and what keeps it from a run here
 * .why = the list of a role's triggs and the list of what is installed say it alike
 *
 * .note = its role is told only where that isn't the role of its skill
 */
export const asRoleTriggTexts = (input: {
  found: RoleTriggFound;
}): string[] => {
  const { filter, role, skill, carrier } = input.found;
  const isOfPeer =
    role !== null &&
    !skill?.includes(`://repo=${role.repo}/role=${role.role}/`);
  return [
    ...(filter && (filter.what !== '*' || filter.when)
      ? [
          [
            ...(filter.what === '*' ? [] : [`on ${filter.what}`]),
            ...(filter.when ? [filter.when] : []),
          ].join(', '),
        ]
      : []),
    ...(isOfPeer ? [`declared by ${role.repo}/${role.role}`] : []),
    ...(carrier === 'none'
      ? ['not run, since neither this tree nor a clone alive here has its role']
      : []),
    ...(carrier === 'clone'
      ? ['runs for as long as a clone with its role is alive here']
      : []),
    ...(carrier === 'unread'
      ? ['not run, since .agent/actors.yml cannot be read']
      : []),
  ];
};
