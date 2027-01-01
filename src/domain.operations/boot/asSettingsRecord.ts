import { ConstraintError } from 'helpful-errors';

/**
 * .what = a settings value narrowed to a record, or a loud refusal
 * .why = a settings file is json a human may edit; a value of the wrong shape is refused, never
 *        dropped or overwritten, so the human's own entries are never lost
 */
export const asSettingsRecord = (input: {
  value: unknown;
  at: string;
}): Record<string, unknown> => {
  // refuse a value that is no record, so a human's entries are never overwritten
  if (
    typeof input.value !== 'object' ||
    input.value === null ||
    Array.isArray(input.value)
  )
    throw new ConstraintError('settings value is not an object', {
      at: input.at,
      hint: 'fix the value in the settings file, then run `rhx init` again',
    });
  return Object.fromEntries(Object.entries(input.value));
};
