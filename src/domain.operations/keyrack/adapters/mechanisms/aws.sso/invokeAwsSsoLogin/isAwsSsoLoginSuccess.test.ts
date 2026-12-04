import { isAwsSsoLoginSuccess } from './isAwsSsoLoginSuccess';

describe('isAwsSsoLoginSuccess', () => {
  test('the success line → true', () => {
    expect(
      isAwsSsoLoginSuccess({
        output:
          'Successfully logged into Start URL: https://x.awsapps.com/start',
      }),
    ).toEqual(true);
  });
  test('a prompt alone → false', () => {
    expect(
      isAwsSsoLoginSuccess({
        output:
          'open the following URL:\n\nhttps://device.sso.us-east-1.amazonaws.com/\n\nThen enter the code:\n\nBPPH-FGHL\n',
      }),
    ).toEqual(false);
  });
});
