import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { asMechFaultNodes } from './asMechFaultNodes';

/**
 * .what = the faults of the manifests → the last branch of a tree, as its lines; none where there is no fault
 */
export const asMechFaultsTree = (input: {
  faults: MechManifestFault[];
}): string[] =>
  asTreeNodeLines({ nodes: asMechFaultNodes(input), indent: '   ' });
