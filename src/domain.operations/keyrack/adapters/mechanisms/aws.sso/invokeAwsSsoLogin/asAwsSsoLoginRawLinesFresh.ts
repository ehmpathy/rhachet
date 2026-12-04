/**
 * .what = cast the cli's output into the whole lines not yet printed
 * .why = a raw passthrough must never print half a line the cli is mid-write on; a flush (the
 *        cli ended) prints the tail too, since no more of it will come
 *
 * .note = blank lines are dropped; `printedLength` advances past them all the same
 */
export const asAwsSsoLoginRawLinesFresh = (input: {
  output: string;
  printedLength: number;
  flush: boolean;
}): { lines: string[]; printedLength: number } => {
  const fresh = input.output.slice(input.printedLength);
  const cut = input.flush ? fresh.length : fresh.lastIndexOf('\n') + 1;
  if (cut <= 0) return { lines: [], printedLength: input.printedLength };
  return {
    lines: fresh
      .slice(0, cut)
      .split('\n')
      .filter((line) => line.trim().length > 0),
    printedLength: input.printedLength + cut,
  };
};
