import { readFileSync } from 'node:fs';

/**
 * .what = rhachet's write-time boot cap, as a node process of its own: a PreToolUse Edit, Write, or
 *         MultiEdit call as json on stdin; exit 0 to allow, exit 2 with the refusal on stderr
 * .why = the hook fires on every write a seat makes to a `.this` role, so it loads only what its
 *        verdict needs: no commander, no bun binary, and the verdict modules on demand. the bash
 *        front (`bin/boot.cap.check.sh`) has already passed every call that names no `.this` role
 *
 * .note = a measure that cannot run allows the write, with a 🟡 line on stderr that names why. the
 *   stop sweep still measures the boot, and a cap that refuses every brief write because its own
 *   measure broke is the worse failure
 */
export const invokeBootCapCheck = async (
  input: { argv: string[] },
  context: { readStdin: () => string },
): Promise<number> => {
  // the caller is named, so a hand run is told apart from a hook run
  const at = input.argv.indexOf('--when');
  const when = at >= 0 ? input.argv[at + 1] : undefined;
  if (when !== 'hook.onTool') {
    process.stderr.write(
      `✋ ConstraintError: --when must be hook.onTool (got '${when ?? ''}')\n   └─ fix: bash node_modules/rhachet/bin/boot.cap.check.sh --when hook.onTool, with the tool call json on stdin\n`,
    );
    return 2;
  }

  // a call with no json moves no boot
  const call = asToolCallOrNull({ text: context.readStdin() });
  if (!call) return 0;
  const cwd = call.cwd ?? process.cwd();

  // the verdict; a measure that cannot run allows the write, loud
  try {
    const { genBootCapVerdictOfWrite } = await import(
      '@src/domain.operations/boot/genBootCapVerdictOfWrite'
    );
    const { getOneBrainTokenCounter } = await import(
      '@src/domain.operations/brainCost/getOneBrainTokenCounter'
    );
    const countTokens = await getOneBrainTokenCounter({ memo: { cwd } });
    const verdict = await genBootCapVerdictOfWrite(
      { tool: call.tool, toolInput: call.toolInput, cwd },
      { countTokens },
    );
    if (verdict.decision === 'allow') return 0;
    process.stderr.write(`${verdict.lines.join('\n')}\n`);
    return 2;
  } catch (error) {
    const message = (
      error instanceof Error ? error.message : String(error)
    ).split('\n')[0];
    process.stderr.write(
      `🟡 boot cap at write: the measure could not run (${message}); this write is allowed unchecked, and the stop sweep still measures the boot\n`,
    );
    return 0;
  }
};

/**
 * .what = whether a parsed json value is a plain object
 */
const isJsonObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

/**
 * .what = the tool call of a PreToolUse payload, or null where the text has no such call
 */
const asToolCallOrNull = (input: {
  text: string;
}): {
  tool: string;
  toolInput: Record<string, unknown>;
  cwd: string | null;
} | null => {
  if (!input.text.trim()) return null;
  const parsed = ((): unknown => {
    try {
      return JSON.parse(input.text);
    } catch (error) {
      if (error instanceof SyntaxError) return null;
      throw error;
    }
  })();
  if (!isJsonObject(parsed)) return null;
  if (typeof parsed.tool_name !== 'string') return null;
  if (!isJsonObject(parsed.tool_input)) return null;
  return {
    tool: parsed.tool_name,
    toolInput: parsed.tool_input,
    cwd: typeof parsed.cwd === 'string' ? parsed.cwd : null,
  };
};

// run as a hook: read the call from stdin, exit by the verdict
if (require.main === module)
  void invokeBootCapCheck(
    { argv: process.argv.slice(2) },
    { readStdin: () => readFileSync(0, 'utf-8') },
  ).then((code) => process.exit(code));
