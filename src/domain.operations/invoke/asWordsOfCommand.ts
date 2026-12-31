/**
 * .what = what a shell would do more with than read it, outside quotes, and the name we give it
 */
const SHELL_CHARS: Record<string, string> = {
  $: 'a `$`',
  '`': 'a backtick',
  '|': 'a pipe',
  '&': 'an `&`',
  ';': 'a `;`',
  '<': 'a redirect',
  '>': 'a redirect',
  '(': 'a subshell',
  ')': 'a subshell',
  '*': 'a glob',
  '?': 'a glob',
  '[': 'a glob',
  '{': 'a brace',
  '\\': 'a backslash',
  '\n': 'a second line',
};

/** the ones a shell still acts on inside double quotes */
const SHELL_CHARS_IN_DOUBLE = ['$', '`', '\\'];

/** the ones a shell acts on at the start of a word alone */
const SHELL_CHARS_AT_START: Record<string, string> = {
  '~': 'a `~`',
  '#': 'a comment',
};

/**
 * .what = the words of a command, as a terminal would read them; or why it can't be read with no shell
 * .why = a trigg's call is run with no shell. so a line that needs one is refused where it is written,
 *   and never run as a guess
 *
 * .note = plain words, `'…'`, and `"…"`, side by side in one word too
 */
export const asWordsOfCommand = (input: {
  command: string;
}): { words: string[]; lack: null } | { words: null; lack: string } => {
  const text = input.command.trim();
  const words: string[] = [];

  // read from one word to the next
  // .note = deliberate mutation: a cursor over the text, local to this read
  let at = 0;
  while (at < text.length) {
    if (/[ \t]/.test(text[at]!)) {
      at += 1;
      continue;
    }
    const read = asWordAt({ text, at });
    if (read.lack !== null) return { words: null, lack: read.lack };
    words.push(read.word);
    at = read.end;
  }
  return { words, lack: null };
};

/**
 * .what = the one word that starts at a place, and where it ends
 */
const asWordAt = (input: {
  text: string;
  at: number;
}):
  | { word: string; end: number; lack: null }
  | { word: null; end: null; lack: string } => {
  const { text } = input;
  const asLack = (lack: string) => ({ word: null, end: null, lack }) as const;

  const start = SHELL_CHARS_AT_START[text[input.at]!];
  if (start) return asLack(`it has ${start} outside single quotes`);

  // each part of the word: a quoted one whole, a plain one letter by letter
  // .note = deliberate mutation: a cursor over the text, local to this read
  const parts: string[] = [];
  let at = input.at;
  while (at < text.length && !/[ \t]/.test(text[at]!)) {
    const char = text[at]!;
    if (char !== "'" && char !== '"') {
      const name = SHELL_CHARS[char];
      if (name) return asLack(`it has ${name} outside single quotes`);
      parts.push(char);
      at += 1;
      continue;
    }

    // a quoted part, to the quote that ends it
    const end = text.indexOf(char, at + 1);
    if (end === -1) return asLack('it has a quote that never ends');
    const quoted = text.slice(at + 1, end);
    const acted = SHELL_CHARS_IN_DOUBLE.find((one) => quoted.includes(one));
    if (char === '"' && acted)
      return asLack(`it has ${SHELL_CHARS[acted]} outside single quotes`);
    parts.push(quoted);
    at = end + 1;
  }
  return { word: parts.join(''), end: at, lack: null };
};
