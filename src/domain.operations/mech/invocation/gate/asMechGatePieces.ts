/**
 * .what = what a gate said on its stderr, by kind
 */
export interface MechGatePieces {
  /** the invocation's own name; null where it never began */
  slug: string | null;

  /** how the invocation went, a word at a time: `began`, `ended`, `cancelled time.wall` */
  verdicts: string[];

  /** lines for a person, as the gate has them */
  say: string;

  /** the last of the skill's own stderr */
  err: string;

  /** whatever came there in no form of the gate's, as of one that crashed */
  rest: string;
}

const HEAD = /^(slug|verdict|say|err) (\d+)\n/;

/**
 * .what = a gate's stderr → each piece it said, by its name and its length
 * .why = the skill's own stderr goes by the same pipe, and may read like any word of ours. a length ahead
 *   means none is ever read as another (F326)
 *
 * .note = by bytes, since a length counts those, and a piece may end midway through a letter
 */
export const asMechGatePieces = (input: { stderr: Buffer }): MechGatePieces => {
  const parts: Record<string, Buffer[]> = {
    slug: [],
    verdict: [],
    say: [],
    err: [],
  };
  let rest = input.stderr;
  for (;;) {
    const head = HEAD.exec(rest.subarray(0, 32).toString('latin1'));
    if (!head) break;
    const [line, name = '', size] = head;
    const until = line.length + Number(size);
    if (until > rest.length) break;
    parts[name]?.push(rest.subarray(line.length, until));
    rest = rest.subarray(until);
  }
  const textOf = (name: string): string =>
    Buffer.concat(parts[name] ?? []).toString('utf8');
  return {
    slug: textOf('slug') || null,
    verdicts: textOf('verdict')
      .split('\n')
      .filter((word) => word.length > 0),
    say: textOf('say'),
    err: textOf('err'),
    rest: rest.toString('utf8'),
  };
};
