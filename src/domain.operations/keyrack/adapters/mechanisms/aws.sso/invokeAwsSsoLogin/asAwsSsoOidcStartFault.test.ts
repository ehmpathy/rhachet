import {
  type AwsSsoOidcStartFault,
  asAwsSsoOidcStartFault,
} from './asAwsSsoOidcStartFault';

/** a named error, as the sdk throws it */
const asNamedError = (input: { name: string }): Error =>
  Object.assign(new Error(input.name), { name: input.name });

const TEST_CASES: {
  description: string;
  given: { error: unknown };
  expect: { output: AwsSsoOidcStartFault | null };
}[] = [
  {
    description: 'a refused connection is an aws out of reach',
    given: {
      error: Object.assign(new Error('refused'), { code: 'ECONNREFUSED' }),
    },
    expect: { output: 'unreachable' },
  },
  {
    description: 'a server fault of aws is an aws out of reach',
    given: { error: asNamedError({ name: 'InternalServerException' }) },
    expect: { output: 'unreachable' },
  },
  {
    description: 'a throttle is a throttle, never a refusal',
    given: { error: asNamedError({ name: 'ThrottlingException' }) },
    expect: { output: 'throttled' },
  },
  {
    description: 'a slow-down is a throttle, never a refusal',
    given: { error: asNamedError({ name: 'SlowDownException' }) },
    expect: { output: 'throttled' },
  },
  {
    description: 'a start url aws rejects is a refusal',
    given: { error: asNamedError({ name: 'InvalidRequestException' }) },
    expect: { output: 'refused' },
  },
  {
    description: 'a client aws rejects is a refusal',
    given: { error: asNamedError({ name: 'InvalidClientException' }) },
    expect: { output: 'refused' },
  },
  {
    description: 'an access aws denies is a refusal',
    given: { error: asNamedError({ name: 'AccessDeniedException' }) },
    expect: { output: 'refused' },
  },
  {
    description:
      'a fault this does not know is null, for the caller to rethrow',
    given: { error: asNamedError({ name: 'SomeNewException' }) },
    expect: { output: null },
  },
  {
    description: 'a value that is no error is null',
    given: { error: 'a string' },
    expect: { output: null },
  },
];

describe('asAwsSsoOidcStartFault', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asAwsSsoOidcStartFault(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    }),
  );
});
