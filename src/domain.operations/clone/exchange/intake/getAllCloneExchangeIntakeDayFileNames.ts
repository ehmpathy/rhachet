import { readdirSync } from 'node:fs';

/** the name of a day file: one UTC day, jsonl */
const DAY_FILE_NAME = /^\d{4}-\d{2}-\d{2}\.jsonl$/;

/**
 * .what = the day files of an intake dir, in day order
 * .why = day names sort as days, so a name sort is a time sort; a reader walks them oldest first
 */
export const getAllCloneExchangeIntakeDayFileNames = (input: {
  intakeDir: string;
}): string[] =>
  readdirSync(input.intakeDir)
    .filter((name) => DAY_FILE_NAME.test(name))
    .sort();
