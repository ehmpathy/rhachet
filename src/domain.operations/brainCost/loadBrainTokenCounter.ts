import { MalfunctionError } from 'helpful-errors';

import type { BrainTokenCounter } from './getOneBrainTokenCounter';

/**
 * .what = decides whether a thrown value is the failure to find the tokenizer module
 * .why = node throws an `Error` with `code: 'MODULE_NOT_FOUND'`, and bun may throw a
 *        `ResolveMessage` that is not an `Error` at all; both name the module in their
 *        message, so the check reads the code and the message off any shape, and only
 *        a failure that names `js-tiktoken` counts
 */
const isTokenizerAbsentError = (error: unknown): boolean => {
  if (typeof error !== 'object' || error === null) return false;
  if (!('message' in error) || typeof error.message !== 'string') return false;
  const message = error.message;
  const code = 'code' in error ? error.code : null;
  if (!message.includes('js-tiktoken')) return false;
  const isCodeAbsent =
    code === 'MODULE_NOT_FOUND' || code === 'ERR_MODULE_NOT_FOUND';
  const isMessageAbsent =
    message.includes('Cannot find module') ||
    message.includes('Cannot find package');
  return isCodeAbsent || isMessageAbsent;
};

/**
 * .what = runs the lazy load of the tokenizer, and names the fix where its module is not found
 * .why = the bytecode bundle builds `js-tiktoken` `--external`, so it loads from rhachet's own
 *        node_modules at the first memo miss. a broken install then throws a bare load error
 *        deep in the call; this frame says what is absent and how to repair it
 * .note = only a failure to find `js-tiktoken` is wrapped. any other error, a failure to find
 *         another module included, is the loader's own and rethrows unchanged, so a real defect
 *         never wears the install hint
 */
export const loadBrainTokenCounter = (input: {
  via: () => BrainTokenCounter;
}): BrainTokenCounter => {
  try {
    return input.via();
  } catch (error) {
    if (!isTokenizerAbsentError(error)) throw error;
    throw new MalfunctionError(
      'js-tiktoken could not be loaded, so tokens cannot be counted',
      {
        hint: 'js-tiktoken is a declared dependency of rhachet; reinstall rhachet with pnpm install or npm install, so its node_modules contain it',
        cause: error instanceof Error ? error : new Error(String(error)),
      },
    );
  }
};
