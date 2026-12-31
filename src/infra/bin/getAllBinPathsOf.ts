import { dirname, join } from 'node:path';

/**
 * .what = where a file of rhachet's own `bin/` may be, the likeliest first
 * .why = our typescript runs from `src/`, from `dist/`, and from inside a compiled program, and has to find
 *   the same `bin/` from each
 *
 * .note = `dist/` has the same depth as `src/`, and a compiled program is in `bin/` beside the rest
 */
export const getAllBinPathsOf = (input: { name: string }): string[] => [
  join(__dirname, '../../../bin', input.name),
  join(dirname(process.execPath), input.name),
];
