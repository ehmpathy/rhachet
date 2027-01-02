import { HelpfulError } from 'helpful-errors';

import type { TreeNode } from '@src/utils/asTreeNodeLines';

/**
 * .what = each metadata field of a boot fault → a branch: `key = value`, or the key over one leaf per item,
 *   the hint last
 * .why = a list as compact json (`["a","b"]`) reads as a blob; one leaf per item scans
 */
export const asBootFaultFieldNodes = (input: { error: Error }): TreeNode[] => {
  const metadata: Record<string, unknown> =
    input.error instanceof HelpfulError ? (input.error.metadata ?? {}) : {};
  const keysOrdered = [
    ...Object.keys(metadata).filter((key) => key !== 'hint'),
    ...('hint' in metadata ? ['hint'] : []),
  ];
  return keysOrdered.flatMap((key) => [
    asFieldNode({ key, value: metadata[key] }),
  ]);
};

const asFieldNode = (input: { key: string; value: unknown }): TreeNode => {
  const { key, value } = input;
  if (!Array.isArray(value) || value.length === 0)
    return `${key} = ${asFieldWords({ value })}`;
  return {
    text: key,
    below: value.flatMap((item) => [asFieldWords({ value: item })]),
  };
};

/**
 * .what = the words for one metadata value
 * .why = an Error serializes to `{}` under JSON.stringify, so a `cause` field would print blank;
 *        its class and message are the reason a human needs
 * .note = a string with a line break is told as json, so it can't break the tree
 */
const asFieldWords = (input: { value: unknown }): string => {
  if (typeof input.value === 'string' && !/[\r\n]/.test(input.value))
    return input.value;
  if (input.value instanceof Error)
    return `${input.value.constructor.name}: ${input.value.message}`;
  return JSON.stringify(input.value);
};
