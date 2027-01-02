import { getAllNamesWithinEditDistance } from '@src/utils/getAllNamesWithinEditDistance';

import type { MechYaml } from './asMechYamlOfText';

/**
 * .what = what to say of a key that its group does not take
 * .why = a key that is dropped with no word is a limit someone believes in and does not have
 *
 * .note = in a file that rhachet wrote, a key we do not know may be of a later version than the one here, so that
 *   version is named (`[i015]`)
 */
export const asLackOfMechYamlKey = (input: {
  key: string;
  of: string;
  keys: string[];
  yaml: MechYaml;
}): string => {
  const { key, keys } = input;
  const { generator } = input.yaml;
  const [near] = getAllNamesWithinEditDistance({ names: keys, nameTyped: key });
  const lack = `\`${key}\` is no key of ${input.of}. it takes ${Array.from(
    keys,
    (one) => `\`${one}\``,
  ).join(', ')}`;

  const nested = asNestedOrNull({ key, keys });
  if (nested) return `${lack}. write it as \`${nested}\``;

  // a key of a later rhachet may be near one of ours by chance, so neither of the two is told without the other
  const hints = [
    ...(near ? [`did you mean \`${near}\`?`] : []),
    ...(generator
      ? [
          `rhachet ${generator} wrote this file, and where that is later than the one here, \`rhx upgrade\` gets one that reads it`,
        ]
      : []),
  ];
  return hints.length ? `${lack}. ${hints.join(' ')}` : lack;
};

/** a report says `iron.ram.size`, so a key with a dot in it is likely that one, as the report has it */
const asNestedOrNull = (input: {
  key: string;
  keys: string[];
}): string | null => {
  const [first = '', ...below] = input.key.split('.');
  if (below.length === 0 || !input.keys.includes(first)) return null;
  return `${first}: ${below.reduceRight((inner, one) => `{ ${one}: ${inner} }`, '…')}`;
};
