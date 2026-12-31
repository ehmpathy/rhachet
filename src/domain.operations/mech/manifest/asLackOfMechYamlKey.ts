import { getAllNamesWithinEditDistance } from '@src/utils/getAllNamesWithinEditDistance';

import type { MechYaml } from './asMechYamlOfText';

/**
 * .what = what to say of a key that its group does not take
 * .why = a key that is dropped with no word is a limit someone believes in and does not have
 *
 * .note = in a file that rhachet wrote, the likely cause is a later version than the one here, so
 *   that version is named (`[i015]`)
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
  if (generator)
    return `${lack}. rhachet ${generator} wrote this file; if that is later than the one here, \`rhx upgrade\` gets one that reads it`;
  return near ? `${lack}. did you mean \`${near}\`?` : lack;
};
