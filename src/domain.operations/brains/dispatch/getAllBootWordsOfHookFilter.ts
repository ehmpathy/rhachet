import {
  HOOK_DISPATCH_BOOT_WORDS,
  HOOK_DISPATCH_MATCHER_LIST,
} from './constants';

/**
 * .what = which boots a boot hook's `filter.what` names, read by claude's matcher grammar: letters,
 *   digits, `_`, `|`, and `,` are a list of whole words, and all else is a regex that may match anywhere
 * .why = a filter that names none of them runs at no boot, and one that names some must be told apart
 *
 * .note = a pattern that won't compile names none
 */
export const getAllBootWordsOfHookFilter = (input: {
  what: string;
}): (typeof HOOK_DISPATCH_BOOT_WORDS)[number][] => {
  const { what } = input;
  if (what === '*') return [...HOOK_DISPATCH_BOOT_WORDS];
  if (HOOK_DISPATCH_MATCHER_LIST.test(what)) {
    const words = what.split(/[|,]/);
    return HOOK_DISPATCH_BOOT_WORDS.filter((word) => words.includes(word));
  }
  try {
    const pattern = new RegExp(what);
    return HOOK_DISPATCH_BOOT_WORDS.filter((word) => pattern.test(word));
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return [];
  }
};
