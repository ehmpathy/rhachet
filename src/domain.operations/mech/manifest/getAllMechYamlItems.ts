import { isSeq, type Node } from 'yaml';

import { asMechYamlNodeMeant } from './asMechYamlNodeMeant';
import { asMechYamlNodeWords } from './asMechYamlNodeWords';
import type { MechYaml } from './asMechYamlOfText';
import type { MechYamlPair } from './getAllMechYamlPairs';
import { getOneMechYamlNodeLine } from './getOneMechYamlNodeLine';

/**
 * .what = the items of a list, or why it is none; a blank one has no items
 * .why = each reader goes through a list the same way, an alias and a blank among what it may meet
 */
export const getAllMechYamlItems = (input: {
  node: Node | null;
  yaml: MechYaml;
}):
  | { items: Omit<MechYamlPair, 'key'>[]; lack: null }
  | { items: null; lack: string } => {
  const { node, yaml } = input;
  if (!node) return { items: [], lack: null };
  if (!isSeq(node))
    return {
      items: null,
      lack: `it is ${asMechYamlNodeWords({ node })}, where a list goes. start each trigg with \`- source:\``,
    };
  return {
    items: Array.from(node.items, (item) => ({
      node: asMechYamlNodeMeant({ node: item, yaml }),
      line: getOneMechYamlNodeLine({ node: item, yaml }),
    })),
    lack: null,
  };
};
