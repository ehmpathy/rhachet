import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';

/**
 * .what = one fault of a manifest, in words: where in its file, what to do, what binds till then, and whose
 *   it is to mend, where that is not this repo
 * .why = an init and a stop both tell it, and a file of a package looks like one that could be edited here
 */
export const asMechFaultLines = (input: {
  fault: MechManifestFault;
}): string[] => {
  const { place, what, binds, owner } = input.fault;
  return [
    ...(place ? [place] : []),
    what,
    ...(binds === null ? [] : [`meanwhile, ${binds}`]),
    ...(owner === 'package'
      ? ['its package has to mend that, and an upgrade of it has the fix']
      : []),
  ];
};
