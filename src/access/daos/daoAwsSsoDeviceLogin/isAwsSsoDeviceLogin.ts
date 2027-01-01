import type { AwsSsoDeviceLogin } from './index';

const isString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;
const isTime = (value: unknown): boolean =>
  isString(value) && !Number.isNaN(Date.parse(value));

/**
 * .what = check that a parsed record has the shape the dao writes
 * .why = a torn write, an older keyrack, or a foreign file must never hand a device code or a
 *        client secret of the wrong shape to aws, nor render a link keyrack never got
 */
export const isAwsSsoDeviceLogin = (
  value: unknown,
): value is AwsSsoDeviceLogin => {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    isTime(record.startedAt) &&
    isTime(record.expiresAt) &&
    typeof record.intervalSeconds === 'number' &&
    Number.isInteger(record.intervalSeconds) &&
    record.intervalSeconds > 0 &&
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
