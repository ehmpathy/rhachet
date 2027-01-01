import type { AwsSsoDeviceLogin } from './index';

/** a string keyrack writes: never empty, since an empty code or url could not be used */
const isString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

/** an instant keyrack writes: a string `Date.parse` reads, so each time judgement can compare it */
const isTime = (value: unknown): boolean =>
  isString(value) && !Number.isNaN(Date.parse(value));

/** the interval keyrack writes: a whole count of seconds, above zero */
const isInterval = (value: unknown): boolean => {
  if (typeof value !== 'object' || value === null) return false;
  // a boundary cast: json off disk is a non-null object here, and ts has no narrower that reads
  // its keys as unknown; each key is checked below before use
  const { seconds, ...rest } = value as Record<string, unknown>;
  return (
    Object.keys(rest).length === 0 &&
    typeof seconds === 'number' &&
    Number.isInteger(seconds) &&
    seconds > 0
  );
};

/**
 * .what = check that a parsed record has the shape the dao writes
 * .why = a torn write, an older keyrack, or a foreign file must never hand a device code or a
 *        client secret of the wrong shape to aws, nor render a link keyrack never got
 */
export const isAwsSsoDeviceLogin = (
  value: unknown,
): value is AwsSsoDeviceLogin => {
  if (typeof value !== 'object' || value === null) return false;
  // a boundary cast, as in `isInterval`: each key is checked below before the guard says yes
  const record = value as Record<string, unknown>;
  return (
    isTime(record.startedAt) &&
    isTime(record.expiresAt) &&
    isInterval(record.interval) &&
    (record.askedAt === null || isTime(record.askedAt)) &&
    isString(record.verificationUri) &&
    isString(record.verificationUriComplete) &&
    isString(record.userCode) &&
    isString(record.deviceCode) &&
    isString(record.clientId) &&
    isString(record.clientSecret) &&
    isTime(record.registrationExpiresAt) &&
    isString(record.region) &&
    isString(record.startUrl) &&
    (record.sessionName === null || isString(record.sessionName))
  );
};
