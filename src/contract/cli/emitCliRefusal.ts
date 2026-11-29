import { asCliArgsEchoLine } from './asCliArgsEchoLine';

/**
 * .what = print a refusal a verb renders itself, close it with the `[args]` echo, and set exit 2
 * .why = a verb that renders its own refusal tree never reaches `emitCliErrorAndExit`, yet a
 *        refusal read from a log must still name how to reproduce it
 *        (`rule.require.refusals-carry-context`)
 */
export const emitCliRefusal = (input: { lines: string[] }): void => {
  console.error(input.lines.join('\n'));
  console.error(asCliArgsEchoLine({ args: process.argv.slice(2) }));
  process.exitCode = 2;
};
