import { z } from 'zod';

import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';

/**
 * .what = what a tool call would do, as far as a cure goes: run a command, read one file, or write one
 *
 * .note = `cwd` is where the brain is, which a path and a command are both read from
 */
export type MechCureAsk =
  | { kind: 'command'; command: string; cwd: string }
  | { kind: 'read' | 'write'; path: string; cwd: string };

const schemaOfToolCall = z.union([
  z.object({
    tool_name: z.literal('Bash'),
    tool_input: z.object({ command: z.string() }),
    cwd: z.string(),
  }),
  z.object({
    tool_name: z.enum(['Read', 'Edit', 'MultiEdit', 'Write']),
    tool_input: z.object({ file_path: z.string() }),
    cwd: z.string(),
  }),
]);

/**
 * .what = the json that claude hands a guard → what that call would do; null where it is of any other kind
 * .why = this is the one place that knows claude's names for its tools
 *
 * .note = a tool that reads many files is no read of one, so it is null as well
 */
export const asMechCureAsk = (input: { json: string }): MechCureAsk | null => {
  const read = schemaOfToolCall.safeParse(
    asJsonParsedOrNull({ content: input.json }),
  );
  if (!read.success) return null;
  const { data } = read;
  if (data.tool_name === 'Bash')
    return {
      kind: 'command',
      command: data.tool_input.command,
      cwd: data.cwd,
    };
  return {
    kind: data.tool_name === 'Read' ? 'read' : 'write',
    path: data.tool_input.file_path,
    cwd: data.cwd,
  };
};
