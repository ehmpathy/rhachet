import { asCloneExchangeIntakeFaultCause } from './asCloneExchangeIntakeFaultCause';
import { getOneCloneExchangeIntakeCursor } from './getOneCloneExchangeIntakeCursor';

/**
 * .what = read one consumer's cursor, as its position or the cause that kept it unread
 * .why = the stop gives each consumer its own outcome: a cursor file that cannot be read fails that
 *   consumer, never the consumers after it
 */
export const getOneCloneExchangeIntakeCursorRead = (input: {
  intakeDir: string;
  consumer: string;
}):
  | { through: string | null; cause: null }
  | { through: null; cause: string } => {
  try {
    const cursor = getOneCloneExchangeIntakeCursor(input);
    return { through: cursor.through, cause: null };
  } catch (error) {
    const cause = asCloneExchangeIntakeFaultCause({ error });
    if (cause === null) throw error;
    return { through: null, cause };
  }
};
