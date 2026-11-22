/**
 * .what = the stop hook's one json reply, its `systemMessage` every notice a released stop owes
 * .why = claude code shows no plain output of a stop hook that exits 0, and reads stdout as one
 *        json object (https://code.claude.com/docs/en/hooks.md#exit-code-output). two notices
 *        (a boot drift, a linked role's content defect) must share one reply, or the second
 *        object breaks the parse and neither surfaces
 *
 * .note = each notice is its own block of lines; a blank line parts one block from the next
 */
export const asHookNoticeReply = (input: { notices: string[][] }): string =>
  JSON.stringify({
    systemMessage: input.notices.map((lines) => lines.join('\n')).join('\n\n'),
  });
