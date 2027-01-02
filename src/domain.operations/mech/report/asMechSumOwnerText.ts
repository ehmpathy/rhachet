import type { MechSumOwner } from '@src/domain.objects/mech/MechSumOwner';

/**
 * .what = whose sum it is, in the words of a report
 */
export const asMechSumOwnerText = (input: { owner: MechSumOwner }): string =>
  input.owner.kind === 'repo'
    ? 'this repo'
    : `role ${input.owner.role.repo}/${input.owner.role.role}`;
