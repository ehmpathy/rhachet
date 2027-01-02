/**
 * .what = the whole of this process's stdin, as text, byte for byte as it was sent
 * .why = a flag that takes `@stdin` lets a long text, or one of many lines, come by a pipe
 */
export const getAllOfStdin = async (): Promise<string> => {
  const parts: Buffer[] = [];
  for await (const part of process.stdin) parts.push(Buffer.from(part));
  return Buffer.concat(parts).toString('utf8');
};
