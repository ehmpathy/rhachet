/**
 * .what = the flags a role-list `prepare:rhachet` init carried, which the repo actor record retires
 * .why = the record names the roles (S7), and a bare init always syncs hooks and keys (F10), so
 *        each of these is either redundant or a second copy of the record that would drift
 *
 * .note = `--roles` and `--hooks` take a value run; `--keys` and `--prep` take none
 */
const ROLE_LIST_FLAGS_WITH_RUN = new Set(['--roles', '--hooks']);
const ROLE_LIST_FLAGS_BARE = new Set(['--keys', '--prep']);

/**
 * .what = rewrite a role-list `prepare:rhachet` command so its init segment is a bare `rhachet init`
 * .why = a role list in `prepare:rhachet` is a second roleset beside the record, and a removal
 *        that touched one and not the other re-linked the role on the next install
 *        (inventory.of=requirements.case=1). with no list left, the record is the one answer
 *
 * .note = only the init segment is touched: the build prefix, and any chained command after a
 *   shell separator, keep their text verbatim, whitespace and all
 * .note = a flag the record does not retire (e.g. `--mode upsert`) stays, in order
 * .note = a command with no rhachet init, or no retired flag, returns verbatim
 * .note = pure transformer — no i/o, deterministic
 */
export const asPrepareRhachetBare = (input: { command: string }): string => {
  // each token with its offsets, so the text around the segment can be sliced verbatim
  const spans = [...input.command.matchAll(/\S+/g)].map((match) => ({
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
  }));
  const tokens = spans.map((span) => input.command.slice(span.start, span.end));

  // locate the init segment: the tokens after `rhachet init`, up to the next shell separator
  const initIndex = tokens.findIndex(
    (token, index) =>
      token === 'init' && isRhachetBin({ token: tokens[index - 1] ?? '' }),
  );
  if (initIndex === -1) return input.command;
  const segmentLength = tokens
    .slice(initIndex + 1)
    .findIndex((token) => isShellSeparator({ token }));
  const segmentEnd =
    segmentLength === -1 ? tokens.length : initIndex + 1 + segmentLength;
  const segment = tokens.slice(initIndex + 1, segmentEnd);

  // keep each token that is no retired flag and no value of one
  const { kept } = segment.reduce<{ kept: string[]; isInRun: boolean }>(
    (state, token) => {
      // a value token: dropped inside a retired flag's run, else kept
      if (!token.startsWith('--'))
        return state.isInRun
          ? state
          : { ...state, kept: [...state.kept, token] };

      // a flag token: a retired flag is dropped (and may open a run); any other is kept
      const name = token.split('=')[0] ?? token;
      if (ROLE_LIST_FLAGS_BARE.has(name)) return { ...state, isInRun: false };
      if (ROLE_LIST_FLAGS_WITH_RUN.has(name))
        return { ...state, isInRun: !token.includes('=') };
      return { kept: [...state.kept, token], isInRun: false };
    },
    { kept: [], isInRun: false },
  );
  if (kept.length === segment.length) return input.command;

  // splice the kept tokens back in after `init`; the text after the segment survives as written
  const head = input.command.slice(0, spans[initIndex]?.end ?? 0);
  const tail = input.command.slice(
    spans[segmentEnd - 1]?.end ?? input.command.length,
  );
  const keptPart = kept.length > 0 ? ` ${kept.join(' ')}` : '';
  return `${head}${keptPart}${tail}`;
};

/**
 * .what = whether a token chains one shell command to the next
 */
const isShellSeparator = (input: { token: string }): boolean =>
  input.token === '&&' ||
  input.token === '||' ||
  input.token === ';' ||
  input.token === '|';

/**
 * .what = whether a token invokes the rhachet cli (`rhachet`, `rhx`, or a path to either)
 */
const isRhachetBin = (input: { token: string }): boolean => {
  const name = input.token.split('/').at(-1) ?? '';
  return name === 'rhachet' || name === 'rhx';
};
