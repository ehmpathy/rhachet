import type { AwsSsoLoginInflight } from './index';

/**
 * .what = check that a parsed record holds the shape the dao writes
 * .why = the record sits in a shared runtime dir; a torn write, an older keyrack, or a foreign
 *        file must never hand a non-number pid to `process.kill`
 */
export const isAwsSsoLoginInflight = (
  value: unknown,
): value is AwsSsoLoginInflight => {
  if (typeof value !== 'object' || value === null) return false;
  if (!('pid' in value) || !('startedAt' in value)) return false;
  return (
    typeof value.pid === 'number' &&
    Number.isInteger(value.pid) &&
    value.pid > 0 &&
    typeof value.startedAt === 'string' &&
    !Number.isNaN(Date.parse(value.startedAt))
  );
};
