/**
 * .what = detect the rejection an aws cli older than the device-code flag prints
 * .why = the old cli exits at once; the human needs the upgrade named, not the raw words
 */
export const isAwsCliDeviceCodeFlagUnknown = (input: {
  output: string;
}): boolean => /unknown options?:[^\n]*--use-device-code/i.test(input.output);
