/**
 * .what = one boot.yml entry the boot drops with no error
 *   - `min`: a say or ref entry that names a `.md.min`. the boot serves the `.md.min` of each `.md`
 *            an entry names, so an entry that names the `.min` itself selects naught
 *   - `not`: a say entry the `not` list also names, as a literal or a glob; `not` wins
 */
export type BootSpecEntryDropped =
  | { kind: 'min'; section: 'say' | 'ref'; entry: string }
  | { kind: 'not'; entry: string };

/**
 * .what = the entries of a boot.yml text that the boot drops with no error
 * .why = each leaves a brief out of the boot and says naught, so a write that adds one is refused
 *        at the write, where the author still has the file open
 *
 * .note = the read is a line rule, not a yaml parse: a `- <entry>` line deeper than its `say:`,
 *   `ref:`, or `not:` line; quotes struck; a blank or `#` line skipped. a spec too broken to parse
 *   still yields its entries, and the parse refusal is the render's to raise
 * .note = a `not` entry matches a say entry as a bash glob: `*` spans any run, `?` one char,
 *   `[...]` a class
 */
export const getAllBootSpecEntriesDropped = (input: {
  text: string;
}): BootSpecEntryDropped[] => {
  const entries = getAllBootSpecSectionEntries({ text: input.text });
  const entriesNot = entries.filter((one) => one.section === 'not');
  const isNotListed = (entry: string): boolean =>
    entriesNot.some((one) => asBashGlobRegex({ glob: one.entry }).test(entry));
  return [
    ...entries.flatMap((one): BootSpecEntryDropped[] =>
      one.section !== 'not' && one.entry.endsWith('.md.min')
        ? [{ kind: 'min', section: one.section, entry: one.entry }]
        : [],
    ),
    ...entries.flatMap((one): BootSpecEntryDropped[] =>
      one.section === 'say' && isNotListed(one.entry)
        ? [{ kind: 'not', entry: one.entry }]
        : [],
    ),
  ];
};

/**
 * .what = each `- <entry>` line of a boot.yml text, with the say, ref, or not section it sits in
 */
const getAllBootSpecSectionEntries = (input: {
  text: string;
}): Array<{ section: 'say' | 'ref' | 'not'; entry: string }> => {
  // ⚠️ .note = deliberate mutation: the section in scope advances line by line
  let section: 'say' | 'ref' | 'not' | null = null;
  let sectionIndent = 0;
  const found: Array<{ section: 'say' | 'ref' | 'not'; entry: string }> = [];
  for (const line of input.text.split('\n')) {
    if (/^[ \t]*(#|$)/.test(line)) continue;
    const indent = line.length - line.trimStart().length;
    const rest = line.slice(indent);

    // an entry of the section in scope
    const entry = section ? /^-[ \t]+([^ \t#]+)/.exec(rest)?.[1] : undefined;
    if (section && entry) {
      found.push({ section, entry: entry.replace(/['"]/g, '') });
      continue;
    }

    // a line at or above the section's own depth ends it; a new section header opens one
    if (section && indent <= sectionIndent) section = null;
    const header = /^(say|ref|not):[ \t]*(#.*)?$/.exec(rest)?.[1];
    if (header === 'say' || header === 'ref' || header === 'not') {
      section = header;
      sectionIndent = indent;
    }
  }
  return found;
};

/**
 * .what = a bash `[[ x == $glob ]]` pattern as a whole-string regex
 */
const asBashGlobRegex = (input: { glob: string }): RegExp => {
  // ⚠️ .note = deliberate mutation: the regex source grows piece by piece, and a class skips ahead
  let source = '^';
  let at = 0;
  while (at < input.glob.length) {
    const piece = asBashGlobPiece({ glob: input.glob, at });
    source += piece.source;
    at = piece.next;
  }
  return new RegExp(`${source}$`, 's');
};

/**
 * .what = the regex source of the one glob token at `at`, and where the next token starts
 */
const asBashGlobPiece = (input: {
  glob: string;
  at: number;
}): { source: string; next: number } => {
  const { glob, at } = input;
  const char = glob[at] ?? '';
  const asLiteral = (text: string): string =>
    text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  if (char === '*') return { source: '.*', next: at + 1 };
  if (char === '?') return { source: '.', next: at + 1 };
  if (char === '\\' && at + 1 < glob.length)
    return { source: asLiteral(glob[at + 1] ?? ''), next: at + 2 };
  const close = char === '[' ? glob.indexOf(']', at + 2) : -1;
  if (close < 0) return { source: asLiteral(char), next: at + 1 };
  const inner = glob.slice(at + 1, close);
  const negated = inner.startsWith('!') ? `^${inner.slice(1)}` : inner;
  return { source: `[${negated.replace(/\\/g, '\\\\')}]`, next: close + 1 };
};
