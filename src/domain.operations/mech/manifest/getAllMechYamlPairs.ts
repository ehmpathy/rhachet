import { isAlias, isMap, isNode, isScalar, isSeq, type Node } from 'yaml';

import { asMechYamlNodeWords } from './asMechYamlNodeWords';
import type { MechYaml } from './asMechYamlOfText';

/**
 * .what = one key of a group, or one entry of a list, with the line it is on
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
      node: asNodeMeant({ node: value, yaml }),
      line: getOneLineOfNode({ node: key, yaml }),
    })),
    lack: null,
  };
};

/**
 * .what = the entries of a list, or why it is none; a blank one has no entries
 */
export const getAllMechYamlEntries = (input: {
  node: Node | null;
  yaml: MechYaml;
}):
  | { entries: Omit<MechYamlPair, 'key'>[]; lack: null }
  | { entries: null; lack: string } => {
  const { node, yaml } = input;
  if (!node) return { entries: [], lack: null };
  if (!isSeq(node))
    return {
      entries: null,
      lack: `it is ${asMechYamlNodeWords({ node })}, where a list goes. start each entry with \`- source:\``,
    };
  return {
    entries: Array.from(node.items, (item) => ({
      node: asNodeMeant({ node: item, yaml }),
      line: getOneLineOfNode({ node: item, yaml }),
    })),
    lack: null,
  };
};

/**
 * .what = the node that is meant: what an alias names, and null for a blank
 */
const asNodeMeant = (input: { node: unknown; yaml: MechYaml }): Node | null => {
  if (!isNode(input.node)) return null;
  const { node: named } = input;
  const node = isAlias(named)
    ? input.yaml.aliases.find((one) => one.alias === named)?.node
    : named;
  if (!node || (isScalar(node) && node.value === null)) return null;
  return node;
};

/**
 * .what = the line a node starts on
 */
const getOneLineOfNode = (input: {
  node: unknown;
  yaml: MechYaml;
}): number | null => {
  if (!isNode(input.node) || !input.node.range) return null;
  return input.yaml.lines.linePos(input.node.range[0]).line || null;
};
