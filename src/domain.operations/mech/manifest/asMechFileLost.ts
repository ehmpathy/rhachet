import type { MechFileLost } from '@src/domain.objects/mech/MechFileRead';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';

/**
 * .what = the faults of one file → how much of it they hide
 * .why = a guard or a keeper that a slip takes out of view must not go away with it (F230). a value at
 *   fault hides naught: that value alone has no limit
 */
export const asMechFileLost = (input: {
  faults: MechManifestFault[];
}): MechFileLost => {
  const { faults } = input;
  if (faults.some((fault) => fault.answer === 'unread')) return 'whole';
  return faults.some(
    (fault) =>
      fault.answer === 'skipped' ||
      (fault.place.startsWith('skills.') && fault.place.endsWith('.keeper')),
  )
    ? 'part'
    : 'none';
};
