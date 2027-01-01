import { genSampleAwsSsoDeviceLogin } from '@src/.test/assets/genSampleAwsSsoDeviceLogin';

import { isAwsSsoDeviceLogin } from './isAwsSsoDeviceLogin';

const RECORD_SOUND = genSampleAwsSsoDeviceLogin();

const TEST_CASES = [
  {
    description: 'a record the dao wrote is a device login',
    given: { value: RECORD_SOUND },
    expect: { output: true },
  },
  {
    description:
      'a record asked once, of a profile with no sso_session, is a device login',
    given: {
      value: {
        ...RECORD_SOUND,
        askedAt: '2027-01-01T10:01:00.000Z',
        sessionName: null,
      },
    },
    expect: { output: true },
  },
  {
    description: 'a bare claim, not yet written, is not',
    given: { value: null },
    expect: { output: false },
  },
  {
    description: 'a non-object is not',
    given: { value: 'device-code-sentinel' },
    expect: { output: false },
  },
  {
    description: 'a record with no device code is not',
    given: { value: { ...RECORD_SOUND, deviceCode: undefined } },
    expect: { output: false },
  },
  {
    description: 'a record with a blank client secret is not',
    given: { value: { ...RECORD_SOUND, clientSecret: '' } },
    expect: { output: false },
  },
  {
    description: 'a record whose expiry is no time is not',
    given: { value: { ...RECORD_SOUND, expiresAt: 'soon' } },
    expect: { output: false },
  },
  {
    description: 'an interval of zero seconds is not',
    given: { value: { ...RECORD_SOUND, interval: { seconds: 0 } } },
    expect: { output: false },
  },
  {
    description: 'an interval in another unit is not',
    given: { value: { ...RECORD_SOUND, interval: { milliseconds: 5000 } } },
    expect: { output: false },
  },
  {
    description: 'an interval with a fraction of a second is not',
    given: { value: { ...RECORD_SOUND, interval: { seconds: 2.5 } } },
    expect: { output: false },
  },
  {
    description: 'the poller record of an older keyrack is not',
    given: { value: { pid: 4242, startedAt: RECORD_SOUND.startedAt } },
    expect: { output: false },
  },
];

describe('isAwsSsoDeviceLogin', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(isAwsSsoDeviceLogin(thisCase.given.value)).toEqual(
        thisCase.expect.output,
      );
    }),
  );
});
