import { isAlias, isNode, isScalar, type Node } from 'yaml';

import type { MechYaml } from './asMechYamlOfText';

/**
 * .what = the node that is meant: what an alias names, and null for a blank
 * .why = no reader of a group or a list has to know of an alias, or of the ways to write a blank
 */
export const asMechYamlNodeMeant = (input: {
  node: unknown;
  yaml: MechYaml;
}): Node | null => {
  if (!isNode(input.node)) return null;
  const { node: named } = input;
  const node = isAlias(named)
    ? input.yaml.aliases.find((one) => one.alias === named)?.node
    : named;
  if (!node || (isScalar(node) && node.value === null)) return null;
  return node;
};
