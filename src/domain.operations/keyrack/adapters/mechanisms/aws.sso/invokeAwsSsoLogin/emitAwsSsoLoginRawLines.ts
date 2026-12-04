import { asAwsSsoLoginRawLinesFresh } from './asAwsSsoLoginRawLinesFresh';

/**
 * .what = print the cli's raw words not yet printed, whole lines only, under the caller's branch
 * .why = words the scrape does not know still reach the human: noisy beats invisible
 *
 * .returns the output length printed so far, for the next call
 */
export const emitAwsSsoLoginRawLines = (input: {
  output: string;
  printedLength: number;
  flush: boolean;
  indent: string;
}): number => {
  const fresh = asAwsSsoLoginRawLinesFresh(input);
  fresh.lines.forEach((line) => console.log(`${input.indent}│  ${line}`));
  return fresh.printedLength;
};
