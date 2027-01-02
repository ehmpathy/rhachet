import { isMap, isScalar, isSeq, type Node } from 'yaml';

/**
 * .what = what a node is, in the words a fault shows its author: the value itself, or its shape
 */
export const asMechYamlNodeWords = (input: { node: Node | null }): string => {
  const { node } = input;
  if (isMap(node)) return 'a group of keys';
  if (isSeq(node)) return 'a list';
  if (!isScalar(node) || node.value === null) return 'blank';
  return JSON.stringify(node.value) ?? String(node.value);
};
