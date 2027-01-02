import { ConstraintError } from 'helpful-errors';

/**
 * .what = `--mode` → a plan, the default, or the act itself
 * .why = a command that changes what others may run shows what it would do first, on every such verb
 */
export const asCliActMode = (input: {
  raw: string | undefined;
}): 'plan' | 'apply' => {
  const raw = input.raw ?? 'plan';
  if (raw === 'plan' || raw === 'apply') return raw;
  throw new ConstraintError(`unknown --mode "${raw}"`, {
    mode: raw,
    hint: 'use --mode plan, the default, which changes naught, or --mode apply',
  });
};
