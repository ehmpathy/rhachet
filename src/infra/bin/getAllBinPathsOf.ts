import { dirname, join } from 'node:path';

/**
 * .what = where a file of rhachet's own `bin/` may be, the likeliest first
 * .why = our typescript runs from `src/`, from `dist/`, and from inside a compiled program, and has to find
 *   the same `bin/` from each
 *
 * .note = `dist/` has the same depth as `src/`
 * .note = a compiled program is in `bin/` beside the rest, and looks there alone. bun writes the path of the
 *   source, on the box that built it, in place of `__dirname`: that may be some other rhachet, or no dir at all
 */
export const getAllBinPathsOf = (input: { name: string }): string[] =>
  process.versions.bun
    ? [join(dirname(process.execPath), input.name)]
    : [join(__dirname, '../../../bin', input.name)];
