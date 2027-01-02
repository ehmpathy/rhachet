import { isNode } from 'yaml';

import type { MechYaml } from './asMechYamlOfText';

/**
 * .what = the line a node starts on; null where that isn't known
 * .why = a fault is told by the line it is on
 */
export const getOneMechYamlNodeLine = (input: {
  node: unknown;
  yaml: MechYaml;
}): number | null => {
  if (!isNode(input.node) || !input.node.range) return null;
  return input.yaml.lines.linePos(input.node.range[0]).line || null;
};
