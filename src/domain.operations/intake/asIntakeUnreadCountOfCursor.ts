/**
 * .what = how many entries sit past a consumer's cursor
 * .why = a cursor with no `through` has read none, so every entry is unread
 */
export const asIntakeUnreadCountOfCursor = (input: {
  entries: Array<{ id: string }>;
  through: string | null;
}): number =>
  input.entries.filter(
    (entry) => input.through === null || entry.id > input.through,
  ).length;
