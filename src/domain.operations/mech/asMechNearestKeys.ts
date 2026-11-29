/**
 * .what = up to three known keys nearest a name no line knows
 * .why = a refusal that names its nearest peers turns a typo into one copy, never a hunt
 *
 * .note = nearest = the keys that contain the longest run of the name's dotted words (a word is cut
 *   at `.`, and a run under 3 chars never counts), so a typo in one word still finds its peers by the
 *   others; no run matches → the first three keys
 * .note = the same walk as the nheuron `tq_nearest`
 */
export const asMechNearestKeys = (input: {
  name: string;
  candidates: string[];
}): string[] => {
  // every run of consecutive dotted words, longest first
  const words = input.name.split('.');
  const runs = [
    ...new Set(
      words.flatMap((_, start) =>
        words
          .slice(start)
          .map((__, index) => words.slice(start, start + index + 1).join('.')),
      ),
    ),
  ].filter((run) => run.length >= 3);
  const lengths = [...new Set(runs.map((run) => run.split('.').length))].sort(
    (a, b) => b - a,
  );

  // the keys of the longest length whose runs any key contains
  const found =
    lengths
      .map((length) =>
        runs
          .filter((run) => run.split('.').length === length)
          .flatMap((run) =>
            input.candidates.filter((candidate) => candidate.includes(run)),
          ),
      )
      .find((keys) => keys.length > 0) ?? input.candidates;
  return [...new Set(found)].slice(0, 3);
};
