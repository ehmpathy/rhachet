import { spawnSync } from 'node:child_process';
import { constants } from 'node:os';

/**
 * .what = what an invocation reads as its stdin: whatever its invoker has, or a text handed to it
 */
export type MechStdin = 'inherit' | { text: string };

/**
 * .what = start one program, wait till it is over, and read what it left
 * .why = a gate, and a skill that no gate can take, are started by the same call: the terminal, the signals,
 *   and the stdin are each its own in both
 *
 * .note = `exit` is 128 + n for one that a signal ended, as a shell has it; null for one that never started
 */
export const execMechProgram = (input: {
  command: [string, ...string[]];
  env: NodeJS.ProcessEnv;
  stdin: MechStdin;
  stdout: 'inherit' | 'read';

  /** the most that each pipe may say; null for what node has by itself */
  said: { most: number } | null;
}): { exit: number | null; stdout: string | null; stderr: Buffer } => {
  const [program, ...args] = input.command;
  const { stdin, stdout, said } = input;
  const ran = spawnSync(program, args, {
    env: input.env,
    stdio: [
      stdin === 'inherit' ? 'inherit' : 'pipe',
      stdout === 'inherit' ? 'inherit' : 'pipe',
      'pipe',
    ],
    ...(stdin === 'inherit' ? {} : { input: stdin.text }),
    ...(said ? { maxBuffer: said.most } : {}),
  });
  return {
    exit: ran.signal ? 128 + constants.signals[ran.signal] : ran.status,
    stdout:
      stdout === 'inherit' ? null : (ran.stdout?.toString('utf8') ?? null),
    stderr: ran.stderr ?? Buffer.alloc(0),
  };
};
