import { readFileSync } from 'node:fs';
import { asCliArgsEchoLine } from './asCliArgsEchoLine';

/**
 * .what = rhachet's write-time boot budget, as a node process of its own: a PreToolUse Edit, Write, or
 *         MultiEdit call as json on stdin; exit 0 to allow, exit 2 with the refusal on stderr
 * .why = the hook fires on every write a seat makes to a `.this` role, so it loads only what its
 *        verdict needs: no commander, no bun binary, and the verdict modules on demand. the bash
 *        front (`bin/boot.budget.check.sh`) has already passed every call that names no `.this` role
 *
 * .note = a measure that cannot run here (no tokenizer, a boot.yml the boot refuses) allows the
 *   write, with a 🟡 line on stderr that names why; the stop sweep still measures the boot. any
 *   other error is a defect of the check, and fails closed as a MalfunctionError on exit 2
 */
export const invokeBootBudgetCheck = async (
  input: { argv: string[] },
  context: { readStdin: () => string },
): Promise<number> => {
  // each refusal closes with the `[args]` echo, so a log names how to reproduce it
  const refuse = (text: string): number => {
    process.stderr.write(
      `${text}\n${asCliArgsEchoLine({ args: input.argv })}\n`,
    );
    return 2;
  };

  // the caller is named, so a hand run is told apart from a hook run
  const at = input.argv.indexOf('--when');
  const when = at >= 0 ? input.argv[at + 1] : undefined;
  if (when !== 'hook.onTool')
    return refuse(
      `✋ ConstraintError: --when must be hook.onTool (got '${when ?? ''}')\n   └─ fix: bash node_modules/rhachet/bin/boot.budget.check.sh --when hook.onTool, with the tool call json on stdin`,
    );

  // a call with no json moves no boot
  const call = asToolCallOrNull({ text: context.readStdin() });
  if (!call) return 0;
  const cwd = call.cwd ?? process.cwd();

  // the verdict; a measure that cannot run allows the write, loud
  try {
    const { genBootBudgetVerdictOfWrite } = await import(
      '@src/domain.operations/boot/genBootBudgetVerdictOfWrite'
    );
    const { getOneBrainTokenCounter } = await import(
      '@src/domain.operations/brainCost/getOneBrainTokenCounter'
    );
    const countTokens = await getOneBrainTokenCounter({ memo: { cwd } });
    const verdict = await genBootBudgetVerdictOfWrite(
      { tool: call.tool, toolInput: call.toolInput, cwd },
      { countTokens },
    );
    if (verdict.decision === 'allow') return 0;
    if (verdict.decision === 'unmeasured')
      return allowUnmeasured({ why: verdict.reason });
    return refuse(verdict.lines.join('\n'));
  } catch (error) {
    const message = (
      error instanceof Error ? error.message : String(error)
    ).split('\n')[0];

    // a tokenizer module absent from this install allows the write, loud
    if (isTokenizerAbsent({ error }))
      return allowUnmeasured({ why: message ?? '' });

    // a defect of the check itself fails closed: exit 2, since a PreToolUse exit 1 lets the write through
    return refuse(
      `💥 MalfunctionError: boot budget at write failed (${message})\n   └─ fix: report this to rhachet; the write is refused until the check is fixed or the boot.yml budget is lifted`,
    );
  }
};

/**
 * .what = allow the write unchecked, with the 🟡 line that names why the measure could not run
 */
const allowUnmeasured = (input: { why: string }): number => {
  process.stderr.write(
    `🟡 boot budget at write: the measure could not run (${input.why}); this write is allowed unchecked, and the stop sweep still measures the boot\n`,
  );
  return 0;
};

/**
 * .what = whether an error means the tokenizer module is absent from this install
 * .why = only that, and a spec the boot refuses (an `unmeasured` verdict), allow the write; every
 *   other error, a ConstraintError among them, is a defect of the check and fails closed
 */
const isTokenizerAbsent = (input: { error: unknown }): boolean => {
  return (
    typeof input.error === 'object' &&
    input.error !== null &&
    'code' in input.error &&
    input.error.code === 'MODULE_NOT_FOUND'
  );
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
  void invokeBootBudgetCheck(
    { argv: process.argv.slice(2) },
    { readStdin: () => readFileSync(0, 'utf-8') },
  ).then((code) => process.exit(code));
