import { HelpfulError } from 'helpful-errors';
import type { z } from 'zod';

import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import type { RoleSkillFound } from '@src/domain.objects/RoleSkill';
import { execMechInvocation } from '@src/domain.operations/mech/invocation/execMechInvocation';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

/**
 * .what = error thrown when a skill exits with non-zero status, or rhachet stopped or refused it
 * .why = enables callers to catch and handle skill failures gracefully
 */
export class SkillExecutionError extends HelpfulError {
  /**
   * .what = the exit code of the skill
   * .why = enables callers to forward the original exit code to process.exit()
   */
  public readonly exitCode: number;

  /**
   * .what = the captured stderr output of the skill
   * .why = enables callers to display the skill's error message cleanly
   */
  public readonly stderr: string | null;

  /**
   * .what = how its invocation went: `ended` where the skill itself chose that exit
   * .why = a skill may exit 2 or 201 by itself, so the code can't say whose word it is
   */
  public readonly how: MechInvocationOutcome['how'];

  /**
   * .what = rhachet's own lines about it, for a person; null where it has none
   */
  public readonly said: string | null;

  constructor(
    message: string,
    metadata: {
      skill: string;
      path: string;
      exitCode: number | null;
      stderr?: string | null;
      how?: MechInvocationOutcome['how'];
      said?: string | null;
    },
  ) {
    super(message, metadata);
    this.exitCode = metadata.exitCode ?? 1;
    this.stderr = metadata.stderr ?? null;
    this.how = metadata.how ?? 'ended';
    this.said = metadata.said ?? null;
  }
}

/**
 * .what = executes a skill with passthrough args
 * .why = runs the discovered skill with full arg passthrough
 *
 * .note = when stream=true (default), stdout streams progressively
 * .note = when stream=false, captures stdout and parses as JSON
 * .note = when schema.output provided, validates output against zod schema
 * .note = stdin is the caller's own, so whatever was piped to it reaches the skill
 * .note = TOutput generic enables type flow when schema provided
 * .note = how it is started, and what may stop it, is `execMechInvocation`'s
 */
export const executeSkill = <TOutput = unknown>(input: {
  skill: RoleSkillFound;
  args: string[];
  stream?: boolean;
  schema?: { output: z.ZodSchema<TOutput> };
}): TOutput => {
  const stream = input.stream ?? true;
  const ran = execMechInvocation({
    skill: input.skill,
    args: input.args,
    trigg: { kind: 'call' },
    clone: process.env[CLONE_ENV_KEYS.serial] || null,
    stdin: 'inherit',
    stdout: stream ? 'inherit' : 'read',
  });

  // throw on non-zero exit, preserve the original exit code and captured stderr
  const how = ran.outcome?.how ?? 'ended';
  if (ran.exit !== 0 || how !== 'ended')
    throw new SkillExecutionError('skill execution failed', {
      skill: input.skill.slug,
      path: input.skill.path,
      exitCode: ran.exit,
      stderr: ran.stderr.trim() || null,
      how,
      said: ran.said || null,
    });

  // it ended well, and rhachet has a word on it still: a process it left, or a budget that could not bind
  if (ran.said) process.stderr.write(ran.said);

  // stream mode has no return value
  if (stream) return undefined as TOutput;

  // capture mode: parse JSON output if present
  const stdout = (ran.stdout ?? '').trim();
  if (!stdout) return undefined as TOutput;

  // parse stdout as JSON
  let parsed: unknown;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    parsed = stdout;
  }

  // validate against schema if provided
  if (input.schema) return input.schema.output.parse(parsed);

  return parsed as TOutput;
};
