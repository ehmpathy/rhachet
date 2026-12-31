import type { Node } from 'yaml';

import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';

import { asLackOfMechYamlKey } from './asLackOfMechYamlKey';
import type { MechYaml } from './asMechYamlOfText';
import { getAllMechYamlPairs } from './getAllMechYamlPairs';

/**
 * .what = the node under each header of a manifest, and a fault for each word at its top that is none
 *
 * .note = such a word is `skipped`, never `ignored`: under a mistyped `triggs` there may be a guard, and
 *   by that answer whoever syncs keeps what the role last had
 */
export const getAllMechYamlHeaders = <THeader extends string>(input: {
  yaml: MechYaml;
  headers: THeader[];
}): {
  nodes: Partial<Record<THeader, Node | null>>;
  faults: MechManifestFault[];
} => {
  const { yaml, headers } = input;
  const pairs = getAllMechYamlPairs({ node: yaml.root, yaml }).pairs ?? [];
  const nodes: Partial<Record<THeader, Node | null>> = {};
  for (const header of headers)
    nodes[header] = pairs.find((one) => one.key === header)?.node ?? null;
  return {
    nodes,
    faults: pairs.flatMap((pair) =>
      headers.some((one) => one === pair.key)
        ? []
        : [
            {
              answer: 'skipped',
              file: yaml.file,
              line: pair.line,
              place: pair.key,
              what: asLackOfMechYamlKey({
                key: pair.key,
                of: 'this file',
                keys: headers,
                yaml,
              }),
              binds: 'what it last had, till it is fixed',
              owner: yaml.owner,
            },
          ],
    ),
  };
};
