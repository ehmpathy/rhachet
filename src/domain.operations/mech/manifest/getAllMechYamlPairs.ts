import { isMap, isScalar, type Node } from 'yaml';

import { asMechYamlNodeMeant } from './asMechYamlNodeMeant';
import { asMechYamlNodeWords } from './asMechYamlNodeWords';
import type { MechYaml } from './asMechYamlOfText';
import { getOneMechYamlNodeLine } from './getOneMechYamlNodeLine';

/**
 * .what = one key of a group, or one trigg of a list, with the line it is on
 *
 * .note = `node` is null where the key has no value: `budget:` with naught after it, or `null`
 */
export interface MechYamlPair {
  key: string;
  node: Node | null;
  line: number | null;
}

/**
 * .what = the keys of a group, or why it is none; a blank one has no keys
 * .why = each reader goes through a group the same way, an alias and a blank among what it may meet
 */
export const getAllMechYamlPairs = (input: {
  node: Node | null;
  yaml: MechYaml;
}): { pairs: MechYamlPair[]; lack: null } | { pairs: null; lack: string } => {
  const { node, yaml } = input;
  if (!node) return { pairs: [], lack: null };
  if (!isMap(node))
    return {
      pairs: null,
      lack: `it is ${asMechYamlNodeWords({ node })}, where a group of keys goes`,
    };
  return {
    pairs: Array.from(node.items, ({ key, value }) => ({
      key: isScalar(key) ? String(key.value) : String(key),
      node: asMechYamlNodeMeant({ node: value, yaml }),
      line: getOneMechYamlNodeLine({ node: key, yaml }),
    })),
    lack: null,
  };
};
