/**
 * .what = how many entries an ack moves a cursor over: past `from`, up to and through `through`
 * .why = the ack reports the size of its move; a cursor with no `from` starts at the first entry
 */
export const asIntakeAckCountOfSpan = (input: {
  entries: Array<{ id: string }>;
  from: string | null;
  through: string;
}): number =>
  input.entries.filter(
    (entry) =>
      (input.from === null || entry.id > input.from) &&
      entry.id <= input.through,
  ).length;
