import { asMechMeasureRunOfOutputs } from './asMechMeasureRunOfOutputs';

const TRACE_HEAD = 'hooks.dispatch[42] PreToolUse';
const TIMES = '0m0.002s 0m0.001s\n0m0.030s 0m0.008s\n';

const TEST_CASES: {
  description: string;
  given: Parameters<typeof asMechMeasureRunOfOutputs>[0];
  expect: Partial<ReturnType<typeof asMechMeasureRunOfOutputs>>;
}[] = [
  {
    description:
      'a rule that ran and allowed: its cpu is the children line of `times`',
    given: {
      status: 0,
      stderr: '',
      traceText: `${TRACE_HEAD} · ran shell, exit 0 · x/guard.sh\n${TRACE_HEAD} · 1 ran · exit 0\n`,
      timesText: TIMES,
      wall: { milliseconds: 41.6 },
    },
    expect: {
      verdict: 'allowed',
      exit: 0,
      path: 'ran',
      cpu: { milliseconds: 38 },
      wall: { milliseconds: 42 },
    },
  },
  {
    description: 'a deny line: blocked, the 🪝 line left out of the text',
    given: {
      status: 2,
      stderr:
        'writes are forbidden here\n🪝 hooks.dispatch PreToolUse blocked by x/forbid.sh (deny)\n',
      traceText: `${TRACE_HEAD} · deny, no process · x/forbid.sh\n`,
      timesText: TIMES,
      wall: { milliseconds: 3 },
    },
    expect: {
      verdict: 'blocked',
      path: 'deny',
      text: 'writes are forbidden here',
    },
  },
  {
    description: 'a fits miss: allowed, skipped by its fits',
    given: {
      status: 0,
      stderr: '',
      traceText: `${TRACE_HEAD} · skip, fits [A-Z]+\\.md does not match the payload · x/readme.sh\n`,
      timesText: TIMES,
      wall: { milliseconds: 2 },
    },
    expect: { verdict: 'allowed', path: 'fits' },
  },
  {
    description: 'a matcher miss: allowed, skipped by its matcher',
    given: {
      status: 0,
      stderr: '',
      traceText: `${TRACE_HEAD} · skip, matcher Write does not fit Bash · x/forbid.sh\n${TRACE_HEAD} · 0 ran · exit 0\n`,
      timesText: TIMES,
      wall: { milliseconds: 2 },
    },
    expect: { verdict: 'allowed', path: 'matcher' },
  },
  {
    description: 'an exit other than 0 or 2 errs; an empty trace reads absent',
    given: {
      status: 1,
      stderr: 'boom',
      traceText: '',
      timesText: '',
      wall: { milliseconds: 2 },
    },
    expect: {
      verdict: 'errored',
      exit: 1,
      path: 'absent',
      cpu: { milliseconds: 0 },
      text: 'boom',
    },
  },
  {
    description: 'a killed run (no status) errs with exit -1',
    given: {
      status: null,
      stderr: '',
      traceText: '',
      timesText: '',
      wall: { milliseconds: 120000 },
    },
    expect: { verdict: 'errored', exit: -1 },
  },
];

describe('asMechMeasureRunOfOutputs', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asMechMeasureRunOfOutputs(thisCase.given)).toMatchObject(
        thisCase.expect,
      );
    }),
  );
});
