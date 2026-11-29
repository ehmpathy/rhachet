import { isAbsolute, join, resolve } from 'node:path';

/**
 * .what = the absolute path a tool call writes, resolved against the call's cwd where relative
 * .why = a tool call may name its file relative to its cwd; the check reads one absolute path
 */
export const asBootBudgetWritePathAbsolute = (input: {
  filePath: string;
  cwd: string;
}): string =>
  resolve(
    isAbsolute(input.filePath)
      ? input.filePath
      : join(input.cwd, input.filePath),
  );
