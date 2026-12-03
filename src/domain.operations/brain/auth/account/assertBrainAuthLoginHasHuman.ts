import { ConstraintError } from 'helpful-errors';

import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

/**
 * .what = refuse a first login when no human can answer its browser prompt
 * .why = case=6 — a clone or a pipe that runs `brains auth set` would hang on an oauth prompt no
 *   one will answer; it must fail at once, and name the command for its human
 * .note = a clone runs in a pty, so a tty alone does not prove a human: the clone serial does
 * .note = the approval url prints on stderr, so stdout stays clean for `--output json`; a stderr
 *   that is not a terminal would hide the url, so it refuses too
 */
export const assertBrainAuthLoginHasHuman = (input: {
  email: string;
  owner: string | null;
  isStdinTTY: boolean;
  isStderrTTY: boolean;
  env: Record<string, string | undefined>;
}): void => {
  // a clone, even one with a pty, has no human at its browser
  const isClone = !!input.env[CLONE_ENV_KEYS.serial];
  if (!isClone && input.isStdinTTY && input.isStderrTTY) return;

  // name the exact command the human runs (case=6 [t0])
  const ownerFlag = input.owner ? ` --owner ${input.owner}` : '';
  throw new ConstraintError('a mint needs a human to approve it in a browser', {
    why: asWhyNoHuman({ isClone, isStdinTTY: input.isStdinTTY }),
    hint: `ask your human to run, at a real terminal: rhx brains auth set --account ${input.email}${ownerFlag}`,
  });
};

/**
 * .what = the reason no human can answer, the most specific first
 * .why = case=6 — the refusal names which seat lacks a human, so the asker knows where to run it
 */
const asWhyNoHuman = (input: {
  isClone: boolean;
  isStdinTTY: boolean;
}): string => {
  if (input.isClone) return 'this runs inside a clone';
  if (!input.isStdinTTY) return 'stdin is not a terminal';
  return 'stderr is not a terminal, so the approval url would not be seen';
};
