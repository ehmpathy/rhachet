import type { invokeAwsSsoLogin } from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin';

type AwsSsoLoginResult = Awaited<ReturnType<typeof invokeAwsSsoLogin>>;

/**
 * .what = a sample result of the one aws sso login op, keyed on its status
 * .why = every unit that mocks the op fakes one of its four ends; one shape keeps the fakes in
 *        step with the op, so a field added to the result breaks here once, not in each suite
 *
 * .note = the exit code defaults to what the op reports for that end: 0 on approval, 1 on a
 *         failure, null where the cli never exited (detached, timedout)
 */
export const genSampleAwsSsoLoginResult = (input: {
  status: AwsSsoLoginResult['status'];
  flow?: AwsSsoLoginResult['flow'];
  exitCode?: number | null;
  output?: string;
  lastGoodAt?: AwsSsoLoginResult['lastGoodAt'];
  userCode?: AwsSsoLoginResult['userCode'];
}): AwsSsoLoginResult => ({
  status: input.status,
  flow: input.flow ?? 'device-code',
  exitCode:
    input.exitCode !== undefined
      ? input.exitCode
      : { approved: 0, failed: 1, detached: null, timedout: null }[input.status],
  output: input.output ?? '',
  lastGoodAt: input.lastGoodAt ?? null,
  userCode: input.userCode ?? null,
});