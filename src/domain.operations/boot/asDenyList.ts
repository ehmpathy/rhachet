import { ConstraintError } from 'helpful-errors';

/**
 * .what = a `permissions.deny` value narrowed to a list of strings, or a loud refusal
 * .why = a deny list of the wrong shape is a human's edit; refuse it, never overwrite it
 */
export const asDenyList = (input: { value: unknown }): string[] => {
  if (
    !Array.isArray(input.value) ||
    !input.value.every((entry) => typeof entry === 'string')
  )
    throw new ConstraintError('permissions.deny is not a list of strings', {
      at: 'permissions.deny',
      hint: 'fix the value in the settings file, then run `rhx init` again',
    });
  return [...input.value];
};
