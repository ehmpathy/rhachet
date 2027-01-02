import { dirname, join } from 'node:path';

/** the dir that bun puts a compiled program's own sources under; no disk has it */
const COMPILED_ROOT = '/$bunfs/';

/**
 * .what = where a file of rhachet's own `bin/` is, whether it is there or not
 * .why = our typescript runs from `src/`, from `dist/`, and from inside a compiled program, and has to find
 *   the same `bin/` from each
 *
 * .note = `dist/` has the same depth as `src/`
 * .note = a compiled program is in `bin/` beside the rest, and looks there. bun writes the path of the
 *   source, on the box that built it, in place of `__dirname`: that may be some other rhachet, or no dir at all
 * .note = it is asked whether it is compiled, and not whether it is bun: under a plain `bun run`, `execPath` is
 *   bun's own program, in a dir of its own
 */
export const getOneBinPathOf = (input: { name: string }): string =>
  process.argv[1]?.startsWith(COMPILED_ROOT)
    ? join(dirname(process.execPath), input.name)
    : join(__dirname, '../../../bin', input.name);
