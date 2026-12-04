import { isAwsCliDeviceCodeFlagUnknown } from './isAwsCliDeviceCodeFlagUnknown';

describe('isAwsCliDeviceCodeFlagUnknown', () => {
  test('an older cli that rejects the flag → true', () => {
    expect(
      isAwsCliDeviceCodeFlagUnknown({
        output: '\naws: error: Unknown options: --use-device-code\n',
      }),
    ).toEqual(true);
  });
  test('a device-code prompt → false', () => {
    expect(
      isAwsCliDeviceCodeFlagUnknown({
        output:
          'open the following URL:\n\nhttps://device.sso.us-east-1.amazonaws.com/\n\nThen enter the code:\n\nBPPH-FGHL\n',
      }),
    ).toEqual(false);
  });
});
