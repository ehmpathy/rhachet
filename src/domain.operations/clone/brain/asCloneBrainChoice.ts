import { ConstraintError } from 'helpful-errors';

/**
 * .what = cast a raw `clone brain set <choice>` argument into the one token `/model` takes
 * .why = the choice lands in the brain's pty as `/model <choice>`. a blank choice would
 *   send a bare `/model`, which opens the picker instead of a set; a choice with a space
 *   or a newline would write a second word or a second line into the pty. so only one
 *   token passes
 */
export const asCloneBrainChoice = (input: { raw: string }): string => {
  const choice = input.raw.trim();

  // a blank, spaced, or multi-line choice would write a picker or a second line into the pty
  if (!/^\S+$/.test(choice))
    throw new ConstraintError(
      'a brain choice must be one token, with no space or line break',
      {
        choice: input.raw,
        hint: "name one model, e.g. rhx clone brain set 'claude-opus-5-5[1m]' --pin",
      },
    );
  return choice;
};
