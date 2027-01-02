import { asDiskRefusalOrNull } from './asDiskRefusalOrNull';

/**
 * .what = what this work came to, or null where the disk would not take it
 * .why = a count or a dir that can't be written is no reason to fail the work it is beside
 *
 * .note = any other error is thrown on
 */
export const withDiskRefusalAsNull = <T>(work: () => T): T | null => {
  try {
    return work();
  } catch (error) {
    if (asDiskRefusalOrNull({ error }) === null) throw error;
    return null;
  }
};
