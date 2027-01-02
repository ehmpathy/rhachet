/**
 * .what = does an event fit a trigg, by that trigg's filter?
 *
 * .note = a filter is a regex over the whole of the event's kind, so `review` never fits `review_comment`. with none,
 *   each event fits; and one with no kind fits no filter
 */
export const isMechSockTriggMatched = (input: {
  kind: string | null;
  filter: string | null;
}): boolean => {
  const { kind, filter } = input;
  if (filter === null) return true;
  return kind !== null && new RegExp(`^(?:${filter})$`).test(kind);
};
